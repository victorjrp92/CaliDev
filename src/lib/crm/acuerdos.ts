import { sql } from "@/lib/db";
import { enlaceFirmante } from "@/lib/contratos/correos";
import { borrarContratoSinFirmas, firmantesDe } from "@/lib/contratos/datos";
import { fechaLarga, htmlAcuerdo, tituloAcuerdo } from "@/lib/contratos/plantilla-acuerdo";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { auditar } from "./auditoria";
import { asegurarEnlace, asegurarPagos, METODOS, type Metodo } from "./cobros";
import { crearContratoCrm, enviarContrato, type ResultadoEnvio } from "./contratos";
import { dia, type Moneda, monto } from "./dinero";
import { exigir, puede } from "./guardia";
import { copPor, tasasDelDia } from "./tasas";

/**
 * Acuerdos de pago (Victor, 7-dic-2026): casi todos los clientes pagan a
 * cuotas y a veces alguien necesita más tiempo. El acuerdo lo deja por escrito
 * y firmado en línea por el cliente (código al correo, la firma de contratos
 * de siempre). Decisiones de Victor: firma SOLO el cliente; el plan puede
 * llevar recargo (valor o %); sin firma caduca a los 7 días.
 *
 * Ciclo:
 * 1. `proponerAcuerdo`: valida las cuotas (pendientes, misma empresa y
 *    moneda), las aparta (`acuerdo_pendiente_id`, así ninguna queda en dos
 *    acuerdos y el agente de cobros no las recuerda), arma el documento y
 *    manda el enlace de firma si hay correo.
 * 2. `revisarAcuerdos` (al firmar, al abrir Cobros y en el cron diario):
 *    - firmado → `aplicar`: en UNA sentencia SQL (la base va por un pooler sin
 *      transacciones) anula las cuotas viejas como «reprogramadas», crea las
 *      nuevas y desactiva los enlaces de Stripe viejos. Si dos procesos lo
 *      intentan a la vez, solo uno cambia algo.
 *    - una cuota apartada se pagó mientras tanto → el acuerdo se cancela con
 *      ese motivo (el plan ya no cuadra con la deuda).
 *    - pasó la fecha sin firma → caduca: se borra el documento sin firmas (el
 *      enlace deja de servir) y las cuotas vuelven a la normalidad.
 * 3. Firmado, el acuerdo se ve «al día», «incumplido» (una cuota nueva
 *    vencida sin pagar) o «cumplido».
 */
export const DIAS_PARA_FIRMAR = 7;
export const MAX_CUOTAS = 24;

export type CuotaPlan = { valor: number; vence: string };
export type EstadoAcuerdo = "esperando" | "firmado" | "vencido" | "cancelado";
export type Cumplimiento = "al_dia" | "incumplido" | "cumplido";

export type Acuerdo = {
  id: number;
  empresa_id: number;
  empresa: string;
  persona_id: number | null;
  persona: string | null;
  correo: string | null;
  contrato_id: number | null;
  estado: EstadoAcuerdo;
  motivo: string;
  moneda: Moneda;
  total_original: string;
  recargo: string;
  recargo_pct: string | null;
  total: string;
  plan: CuotaPlan[];
  metodo: Metodo;
  vence_firma: string;
  firmado_at: string | null;
  aplicado_at: string | null;
  cierre_motivo: string | null;
  created_at: string;
  originales: { id: number; descripcion: string | null; concepto: string; valor: string; vence_at: string; estado: string }[];
  cuotas: { id: number; n: number; valor: string; vence_at: string; estado: string; pagado_at: string | null }[];
  cumplimiento: Cumplimiento | null;
  /** El enlace de firma del cliente, solo mientras espera y para quien tiene `contrato:enviar`. */
  enlace?: string;
};

type Fila = Omit<Acuerdo, "originales" | "cuotas" | "cumplimiento" | "enlace">;

async function filas(f: { id?: number | null; empresaId?: number | null; estado?: string | null; contratoId?: number | null }): Promise<Fila[]> {
  const r = await sql<Fila>`
    SELECT a.id, a.empresa_id, e.nombre AS empresa, a.persona_id, p.nombre AS persona, p.correo, a.contrato_id, a.estado, a.motivo,
      a.moneda, a.total_original, a.recargo, a.recargo_pct, a.total, a.plan, a.metodo, a.vence_firma::text AS vence_firma,
      a.firmado_at, a.aplicado_at, a.cierre_motivo, a.created_at
    FROM crm_acuerdos a JOIN crm_empresas e ON e.id = a.empresa_id LEFT JOIN crm_personas p ON p.id = a.persona_id
    WHERE (${f.id ?? null}::int IS NULL OR a.id = ${f.id ?? null})
      AND (${f.empresaId ?? null}::int IS NULL OR a.empresa_id = ${f.empresaId ?? null})
      AND (${f.estado ?? null}::text IS NULL OR a.estado = ${f.estado ?? null})
      AND (${f.contratoId ?? null}::int IS NULL OR a.contrato_id = ${f.contratoId ?? null})
    ORDER BY a.created_at DESC, a.id DESC LIMIT 300`;
  return r.rows.map((x) => ({ ...x, plan: typeof x.plan === "string" ? JSON.parse(x.plan) : x.plan }));
}

async function completar(actor: Actor | null, rows: Fila[], hoy: string): Promise<Acuerdo[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const orig = (await sql<Acuerdo["originales"][number] & { acuerdo_id: number }>`
    SELECT ac.acuerdo_id, c.id, c.descripcion, c.concepto, c.valor, c.vence_at::text AS vence_at, c.estado
    FROM crm_acuerdo_cobros ac JOIN crm_cobros c ON c.id = ac.cobro_id WHERE ac.acuerdo_id = ANY(${ids}::int[]) ORDER BY c.vence_at, c.id`).rows;
  const nuevas = (await sql<Acuerdo["cuotas"][number] & { acuerdo_id: number }>`
    SELECT acuerdo_id, id, acuerdo_cuota AS n, valor, vence_at::text AS vence_at, estado, pagado_at
    FROM crm_cobros WHERE acuerdo_id = ANY(${ids}::int[]) ORDER BY acuerdo_cuota`).rows;
  const conEnlace = actor ? puede(actor, "contrato:enviar") : false;
  const out: Acuerdo[] = [];
  for (const r of rows) {
    const cuotas = nuevas.filter((c) => c.acuerdo_id === r.id).map(({ acuerdo_id: _, ...c }) => c);
    const vivas = cuotas.filter((c) => c.estado !== "anulado");
    const cumplimiento: Cumplimiento | null = r.estado !== "firmado" ? null
      : vivas.length && vivas.every((c) => c.estado === "pagado") ? "cumplido"
      : vivas.some((c) => c.estado === "pendiente" && c.vence_at < hoy) ? "incumplido" : "al_dia";
    let enlace: string | undefined;
    if (conEnlace && r.estado === "esperando" && r.contrato_id) {
      const f = (await firmantesDe(r.contrato_id)).find((x) => !x.firmado_at);
      if (f) enlace = enlaceFirmante(f);
    }
    out.push({ ...r, originales: orig.filter((o) => o.acuerdo_id === r.id).map(({ acuerdo_id: _, ...o }) => o), cuotas, cumplimiento, ...(enlace ? { enlace } : {}) });
  }
  return out;
}

export async function listarAcuerdos(actor: Actor, f: { empresaId?: number | null; estado?: string | null } = {}, ahora = new Date()): Promise<Acuerdo[]> {
  exigir(actor, "finanzas:leer");
  if (f.estado && !["esperando", "firmado", "vencido", "cancelado"].includes(f.estado)) throw new ErrorCrm(400, "campo_invalido", "estado: esperando, firmado, vencido o cancelado.", "estado");
  return completar(actor, await filas(f), diaColombia(null, ahora).dia);
}

export async function acuerdoPorId(actor: Actor | null, id: number, ahora = new Date()): Promise<Acuerdo> {
  if (actor) exigir(actor, "finanzas:leer");
  const [a] = await completar(actor, await filas({ id }), diaColombia(null, ahora).dia);
  if (!a) throw new ErrorCrm(404, "no_existe", `No hay acuerdo de pago ${id}.`);
  return a;
}

/* ---------- Proponer ---------- */

const sumarDias = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const redondear = (n: number, m: Moneda) => (m === "COP" ? Math.round(n) : Math.round(n * 100) / 100);

/** El plan escrito → cuotas validadas: 1 a 24, valores > 0, fechas desde hoy y en orden. */
export function leerPlan(v: unknown, hoy: string): CuotaPlan[] {
  if (!Array.isArray(v) || !v.length) throw new ErrorCrm(400, "campo_requerido", "cuotas: al menos una, con valor y vence.", "cuotas");
  if (v.length > MAX_CUOTAS) throw new ErrorCrm(400, "campo_invalido", `cuotas: como mucho ${MAX_CUOTAS}.`, "cuotas");
  const plan = v.map((c, i) => {
    const x = (c ?? {}) as Record<string, unknown>;
    const vence = dia(x.vence, `cuotas[${i}].vence`, { requerido: true })!;
    if (vence < hoy) throw new ErrorCrm(400, "campo_invalido", `La cuota ${i + 1} no puede vencer antes de hoy.`, "cuotas");
    return { valor: monto(x.valor, `cuotas[${i}].valor`, { requerido: true, positivo: true })!, vence };
  });
  for (let i = 1; i < plan.length; i++) {
    if (plan[i].vence <= plan[i - 1].vence) throw new ErrorCrm(400, "campo_invalido", `La cuota ${i + 1} debe vencer después de la ${i}.`, "cuotas");
  }
  return plan;
}

type Original = { id: number; empresa_id: number; empresa: string; persona_id: number | null; moneda: Moneda; valor: string; estado: string; acuerdo_pendiente_id: number | null; metodo: Metodo; descripcion: string | null; concepto: string; vence_at: string };

export type ResultadoAcuerdo = { acuerdo: Acuerdo; envio: ResultadoEnvio | null; aviso: string | null };

/**
 * Propone el acuerdo y, si `enviar` no es false y el cliente tiene correo,
 * manda el enlace de firma. Recargo: `recargo` (valor) o `recargo_pct`.
 */
export async function proponerAcuerdo(actor: Actor, d: Record<string, unknown>, ahora = new Date()): Promise<ResultadoAcuerdo> {
  exigir(actor, "cobros:crear");
  exigir(actor, "contratos:escribir");
  const hoy = diaColombia(null, ahora).dia;
  const motivo = typeof d.motivo === "string" ? d.motivo.trim().slice(0, 500) : "";
  if (!motivo) throw new ErrorCrm(400, "campo_requerido", "Escribe el motivo del acuerdo (queda en el documento).", "motivo");
  const ids = Array.isArray(d.cobro_ids) ? [...new Set(d.cobro_ids.map(Number))] : [];
  if (!ids.length || ids.some((x) => !Number.isInteger(x) || x <= 0)) throw new ErrorCrm(400, "campo_requerido", "cobro_ids: las cuotas pendientes que se renegocian.", "cobro_ids");

  const orig = (await sql<Original>`
    SELECT c.id, c.empresa_id, e.nombre AS empresa, c.persona_id, c.moneda, c.valor, c.estado, c.acuerdo_pendiente_id, c.metodo,
      c.descripcion, c.concepto, c.vence_at::text AS vence_at
    FROM crm_cobros c JOIN crm_empresas e ON e.id = c.empresa_id WHERE c.id = ANY(${ids}::int[]) ORDER BY c.vence_at, c.id`).rows;
  if (orig.length !== ids.length) throw new ErrorCrm(404, "no_existe", `No existe el cobro ${ids.find((x) => !orig.some((o) => o.id === x))}.`, "cobro_ids");
  const noPend = orig.find((o) => o.estado !== "pendiente");
  if (noPend) throw new ErrorCrm(409, "no_pendiente", `El cobro ${noPend.id} ya está ${noPend.estado}: solo se renegocia lo pendiente.`, "cobro_ids");
  const apartado = orig.find((o) => o.acuerdo_pendiente_id);
  if (apartado) throw new ErrorCrm(409, "en_acuerdo", `El cobro ${apartado.id} ya está en el acuerdo N.º ${apartado.acuerdo_pendiente_id}, que espera firma.`, "cobro_ids");
  if (new Set(orig.map((o) => o.empresa_id)).size > 1) throw new ErrorCrm(400, "campo_invalido", "Todas las cuotas deben ser del mismo cliente.", "cobro_ids");
  if (new Set(orig.map((o) => o.moneda)).size > 1) throw new ErrorCrm(400, "campo_invalido", "Todas las cuotas deben estar en la misma moneda.", "cobro_ids");
  const m = orig[0].moneda;
  const empresaId = orig[0].empresa_id;

  const totalOriginal = Math.round(orig.reduce((s, o) => s + Number(o.valor), 0) * 100) / 100;
  if (d.recargo != null && d.recargo !== "" && d.recargo_pct != null && d.recargo_pct !== "") throw new ErrorCrm(400, "campo_invalido", "Recargo: en valor o en porcentaje, no los dos.", "recargo");
  const pct = monto(d.recargo_pct, "recargo_pct");
  if (pct !== null && pct > 100) throw new ErrorCrm(400, "campo_invalido", "recargo_pct: de 0 a 100.", "recargo_pct");
  const recargo = pct !== null ? redondear((totalOriginal * pct) / 100, m) : monto(d.recargo, "recargo") ?? 0;
  const total = Math.round((totalOriginal + recargo) * 100) / 100;
  const plan = leerPlan(d.cuotas, hoy);
  const suma = Math.round(plan.reduce((s, c) => s + c.valor, 0) * 100) / 100;
  if (Math.abs(suma - total) > 0.009) throw new ErrorCrm(400, "no_cuadra", `Las cuotas suman ${suma} y deben sumar ${total} (lo pendiente${recargo ? " más el recargo" : ""}).`, "cuotas");

  const metodo = (d.metodo ?? orig[0].metodo) as Metodo;
  if (!(METODOS as readonly string[]).includes(metodo)) throw new ErrorCrm(400, "campo_invalido", "metodo: stripe, transferencia o efectivo.", "metodo");
  if (metodo === "stripe" && m === "COP") throw new ErrorCrm(400, "campo_invalido", "Stripe cobra en EUR o USD. En pesos, usa transferencia.", "metodo");

  let personaId = d.persona_id == null || d.persona_id === "" ? orig.find((o) => o.persona_id)?.persona_id ?? null : Number(d.persona_id);
  if (personaId !== null) {
    const p = (await sql<{ id: number }>`SELECT id FROM crm_personas WHERE id = ${personaId}`).rows[0];
    if (!p) throw new ErrorCrm(404, "no_existe", `No hay persona ${personaId}.`, "persona_id");
  }
  personaId ??= (await sql<{ id: number }>`SELECT id FROM crm_personas WHERE empresa_id = ${empresaId} AND fusionada_en IS NULL ORDER BY (correo IS NULL), id LIMIT 1`).rows[0]?.id ?? null;
  const venceFirma = sumarDias(hoy, DIAS_PARA_FIRMAR);

  const ins = await sql<{ id: number }>`
    INSERT INTO crm_acuerdos (empresa_id, persona_id, motivo, moneda, total_original, recargo, recargo_pct, total, plan, metodo, vence_firma, creado_por)
    VALUES (${empresaId}, ${personaId}, ${motivo}, ${m}, ${totalOriginal}, ${recargo}, ${pct}, ${total}, ${JSON.stringify(plan)}::jsonb, ${metodo}, ${venceFirma}, ${actor.usuario.id})
    RETURNING id`;
  const id = ins.rows[0].id;
  const deshacer = async () => {
    await sql`UPDATE crm_cobros SET acuerdo_pendiente_id = NULL WHERE acuerdo_pendiente_id = ${id}`;
    await sql`DELETE FROM crm_acuerdo_cobros WHERE acuerdo_id = ${id}`;
    await sql`DELETE FROM crm_acuerdos WHERE id = ${id}`;
  };
  // Apartar en una sola sentencia: si otra persona apartó o pagó una cuota en el medio, no se aparta ninguna.
  const apartadas = await sql<{ id: number }>`
    WITH libres AS (
      SELECT id FROM crm_cobros WHERE id = ANY(${ids}::int[]) AND estado = 'pendiente' AND acuerdo_pendiente_id IS NULL FOR UPDATE
    )
    UPDATE crm_cobros SET acuerdo_pendiente_id = ${id}
    WHERE id IN (SELECT id FROM libres) AND (SELECT COUNT(*) FROM libres) = ${ids.length}
    RETURNING id`;
  if (apartadas.rows.length !== ids.length) {
    await deshacer();
    throw new ErrorCrm(409, "en_acuerdo", "Una de las cuotas cambió mientras tanto (se pagó o entró en otro acuerdo). Recarga.");
  }
  await sql`INSERT INTO crm_acuerdo_cobros (acuerdo_id, cobro_id) SELECT ${id}, unnest(${ids}::int[])`;

  let contratoId: number;
  try {
    const persona = personaId ? (await sql<{ nombre: string }>`SELECT nombre FROM crm_personas WHERE id = ${personaId}`).rows[0]?.nombre ?? null : null;
    const html = htmlAcuerdo({
      numero: id, fecha: hoy, empresa: orig[0].empresa, persona, moneda: m, motivo,
      originales: orig.map((o) => ({ descripcion: o.descripcion ?? `${o.concepto[0].toUpperCase()}${o.concepto.slice(1)}`, valor: Number(o.valor), vence: o.vence_at })),
      plan, totalOriginal, recargo, recargoPct: pct, total, venceFirma,
    });
    const c = await crearContratoCrm(actor, {
      plantilla: "libre",
      titulo: tituloAcuerdo({ numero: id, empresa: orig[0].empresa }),
      html,
      firmantes: [{ rol: "cliente", etiqueta: "El Cliente" }],
      alFirmar: {
        asunto: `Acuerdo de pago N.º ${id} firmado`,
        texto: `Gracias. Tu acuerdo de pago quedó firmado y registrado. Las nuevas fechas son:\n${plan.map((x, i) => `- Cuota ${i + 1}: a más tardar el ${fechaLarga(x.vence)}`).join("\n")}\n\nCualquier duda, responde este correo.`,
      },
      personaId,
      empresaId,
    });
    contratoId = c.id;
  } catch (e) {
    await deshacer();
    throw e;
  }
  await sql`UPDATE crm_acuerdos SET contrato_id = ${contratoId} WHERE id = ${id}`;
  await auditar(actor, "proponer", "acuerdo", id, null, { cobros: ids, plan, total_original: totalOriginal, recargo, total, metodo, contrato_id: contratoId, vence_firma: venceFirma });

  let envio: ResultadoEnvio | null = null;
  let aviso: string | null = null;
  if (d.enviar !== false) {
    try {
      envio = await enviarContrato(actor, contratoId, { correo: typeof d.correo === "string" ? d.correo : null });
    } catch (e) {
      aviso = `El acuerdo quedó creado, pero el enlace no salió por correo: ${(e as Error).message} Cópialo y mándalo por WhatsApp.`;
    }
  }
  return { acuerdo: await acuerdoPorId(actor, id, ahora), envio, aviso };
}

/* ---------- Cancelar, aplicar, caducar ---------- */

async function liberar(id: number) {
  await sql`UPDATE crm_cobros SET acuerdo_pendiente_id = NULL WHERE acuerdo_pendiente_id = ${id}`;
}

/** Cierra un acuerdo que espera firma (cancelado o vencido): borra el documento sin firmas y suelta las cuotas. Devuelve false si ya estaba firmado. */
async function cerrar(a: Fila, estado: "cancelado" | "vencido", motivo: string, actor: Actor | null): Promise<boolean> {
  if (a.contrato_id) {
    // Lo mismo que borrarContratoCrm: sin firmas, el documento se borra y su enlace deja de servir.
    const fs = await firmantesDe(a.contrato_id);
    if (!(await borrarContratoSinFirmas(a.contrato_id))) return false;
    await sql`DELETE FROM crm_personas_ref WHERE tabla = 'contrato_firmantes' AND ref_id = ANY(${fs.map((f) => String(f.id))}::text[])`;
    await sql`DELETE FROM crm_contrato_envios WHERE contrato_id = ${a.contrato_id}`;
    await sql`DELETE FROM crm_contratos WHERE contrato_id = ${a.contrato_id}`;
  }
  const r = await sql`UPDATE crm_acuerdos SET estado = ${estado}, cierre_motivo = ${motivo} WHERE id = ${a.id} AND estado = 'esperando' RETURNING id`;
  await liberar(a.id);
  if (r.rows.length) await auditar(actor, estado === "vencido" ? "caducar" : "cancelar", "acuerdo", a.id, { estado: "esperando" }, { estado, motivo });
  return true;
}

export async function cancelarAcuerdo(actor: Actor, id: number, motivo: unknown, ahora = new Date()): Promise<Acuerdo> {
  exigir(actor, "cobros:crear");
  const m = typeof motivo === "string" ? motivo.trim().slice(0, 500) : "";
  if (!m) throw new ErrorCrm(400, "campo_requerido", "Di por qué se cancela el acuerdo.", "motivo");
  const [a] = await filas({ id });
  if (!a) throw new ErrorCrm(404, "no_existe", `No hay acuerdo de pago ${id}.`);
  if (a.estado !== "esperando") throw new ErrorCrm(409, "no_esperando", `Este acuerdo ya está ${a.estado}.`);
  if (!(await cerrar(a, "cancelado", m, actor))) {
    await revisarAcuerdos(ahora, { contratoId: a.contrato_id });
    throw new ErrorCrm(409, "ya_firmado", "El cliente ya lo firmó: el acuerdo quedó aplicado y no se cancela.");
  }
  return acuerdoPorId(actor, id, ahora);
}

/**
 * Aplica un acuerdo firmado en una sola sentencia. Guarda: todas sus cuotas
 * siguen pendientes y apartadas por él; si no, no cambia nada y devuelve
 * `conflicto`. Idempotente: con `aplicado_at` ya puesto no hace nada.
 */
async function aplicar(a: Fila, firmadoAt: string, ahora: Date): Promise<"aplicado" | "conflicto" | "nada"> {
  await asegurarPagos();
  let tasas: { eur: number; cop: number };
  try {
    const t = await tasasDelDia(null, {}, ahora);
    tasas = { eur: t.eur, cop: copPor(a.moneda, t) };
  } catch {
    // Sin tasa de hoy: la de las cuotas que se reemplazan (es la misma moneda).
    const o = (await sql<{ tasa_eur: string; tasa_cop: string }>`
      SELECT c.tasa_eur, c.tasa_cop FROM crm_acuerdo_cobros ac JOIN crm_cobros c ON c.id = ac.cobro_id WHERE ac.acuerdo_id = ${a.id} ORDER BY c.id DESC LIMIT 1`).rows[0];
    tasas = { eur: Number(o.tasa_eur), cop: Number(o.tasa_cop) };
  }
  const motivo = `Reprogramado por el acuerdo de pago N.º ${a.id}`;
  const r = (await sql<{ aplicado: number; anulados: number; nuevos: number[] | null; enlaces: number }>`
    WITH ac AS (
      UPDATE crm_acuerdos SET estado = 'firmado', firmado_at = ${firmadoAt}, aplicado_at = NOW()
      WHERE id = ${a.id} AND estado = 'esperando' AND aplicado_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM crm_acuerdo_cobros x JOIN crm_cobros c ON c.id = x.cobro_id
          WHERE x.acuerdo_id = ${a.id} AND (c.estado <> 'pendiente' OR c.acuerdo_pendiente_id IS DISTINCT FROM ${a.id}))
      RETURNING id, empresa_id, persona_id, moneda, plan, metodo, creado_por
    ),
    viejos AS (
      UPDATE crm_cobros c SET estado = 'anulado', motivo_anulacion = ${motivo}, acuerdo_pendiente_id = NULL
      FROM ac WHERE c.acuerdo_pendiente_id = ac.id AND c.estado = 'pendiente'
      RETURNING c.id, c.payment_link_id
    ),
    nuevos AS (
      INSERT INTO crm_cobros (empresa_id, persona_id, concepto, descripcion, valor, moneda, tasa_eur, tasa_cop, vence_at, metodo, creado_por, acuerdo_id, acuerdo_cuota)
      SELECT ac.empresa_id, ac.persona_id, 'cuota',
        'Cuota ' || p.n || ' de ' || jsonb_array_length(ac.plan) || ' · acuerdo de pago N.º ' || ac.id,
        (p.x->>'valor')::numeric, ac.moneda, ${tasas.eur}, ${tasas.cop}, (p.x->>'vence')::date, ac.metodo, ac.creado_por, ac.id, p.n
      FROM ac CROSS JOIN LATERAL jsonb_array_elements(ac.plan) WITH ORDINALITY AS p(x, n)
      RETURNING id
    ),
    enlaces AS (
      UPDATE payment_links SET status = 'cancelled'
      WHERE id IN (SELECT payment_link_id FROM viejos WHERE payment_link_id IS NOT NULL) AND status = 'pending'
      RETURNING id
    )
    SELECT (SELECT COUNT(*) FROM ac)::int AS aplicado, (SELECT COUNT(*) FROM viejos)::int AS anulados,
      (SELECT array_agg(id) FROM nuevos) AS nuevos, (SELECT COUNT(*) FROM enlaces)::int AS enlaces`).rows[0];
  if (r.aplicado) {
    for (const c of r.nuevos ?? []) await asegurarEnlace(c, ahora);
    await auditar(null, "aplicar", "acuerdo", a.id, { estado: "esperando" }, { estado: "firmado", firmado_at: firmadoAt, anulados: r.anulados, nuevos: r.nuevos, enlaces_cancelados: r.enlaces });
    return "aplicado";
  }
  const ahoraEstado = (await sql<{ estado: string }>`SELECT estado FROM crm_acuerdos WHERE id = ${a.id}`).rows[0]?.estado;
  return ahoraEstado === "esperando" ? "conflicto" : "nada";
}

/**
 * Revisa los acuerdos que esperan firma: aplica los firmados, cancela los que
 * ya no cuadran (una cuota se pagó en el medio) y caduca los vencidos. La
 * llaman la firma (con su contrato), Cobros al abrirse y el cron diario.
 */
export async function revisarAcuerdos(ahora = new Date(), o: { contratoId?: number | null } = {}): Promise<{ aplicados: number; vencidos: number; cancelados: number; errores: string[] }> {
  const hoy = diaColombia(null, ahora).dia;
  const res = { aplicados: 0, vencidos: 0, cancelados: 0, errores: [] as string[] };
  for (const a of await filas({ estado: "esperando", contratoId: o.contratoId ?? null })) {
    try {
      const fs = a.contrato_id ? await firmantesDe(a.contrato_id) : [];
      const firmado = fs.length > 0 && fs.every((f) => f.firmado_at);
      if (firmado) {
        const cuando = fs.map((f) => new Date(f.firmado_at!).toISOString()).sort().at(-1)!;
        const r = await aplicar(a, cuando, ahora);
        if (r === "aplicado") res.aplicados++;
        else if (r === "conflicto") {
          // Firmado, pero una cuota ya no está pendiente: el plan no corresponde a la deuda.
          await sql`UPDATE crm_acuerdos SET estado = 'cancelado', firmado_at = ${cuando},
            cierre_motivo = 'Firmado, pero una de sus cuotas se pagó o se anuló antes de aplicarlo: revisa y, si hace falta, propón otro acuerdo.'
            WHERE id = ${a.id} AND estado = 'esperando'`;
          await liberar(a.id);
          await auditar(null, "cancelar", "acuerdo", a.id, { estado: "esperando" }, { estado: "cancelado", motivo: "cuota cambiada antes de aplicar" });
          res.cancelados++;
        }
        continue;
      }
      const cambiada = (await sql<{ id: number }>`
        SELECT c.id FROM crm_acuerdo_cobros x JOIN crm_cobros c ON c.id = x.cobro_id
        WHERE x.acuerdo_id = ${a.id} AND c.estado <> 'pendiente' LIMIT 1`).rows[0];
      if (cambiada) {
        if (await cerrar(a, "cancelado", `La cuota ${cambiada.id} se pagó o se anuló antes de firmar.`, null)) res.cancelados++;
        continue;
      }
      if (a.vence_firma < hoy && (await cerrar(a, "vencido", `Sin firma al ${a.vence_firma}.`, null))) res.vencidos++;
    } catch (e) {
      res.errores.push(`acuerdo ${a.id}: ${(e as Error).message}`);
    }
  }
  return res;
}
