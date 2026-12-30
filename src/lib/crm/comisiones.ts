import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { auditar } from "./auditoria";
import { dia, type Moneda, monto } from "./dinero";
import { exigir, puede } from "./guardia";
import { METODOS_PAGO } from "./categorias-finanzas";
import { premiosAlDia } from "./premios";
import { copPor, tasasDelDia } from "./tasas";

/**
 * Comisiones del vendedor (docs/crm/spec-vendedor.md §5.1, decisiones de
 * Victor del 7-dic-2026):
 *
 * - Se calculan sobre LO PACTADO al ganar (arranque y mensualidad de la
 *   oportunidad), en COP con la tasa de ese día, con la regla vigente ese día.
 *   La regla queda copiada en la comisión: cambiarla después no la toca.
 * - pactada → por_pagar cuando entra el primer pago de esa venta → pagada
 *   cuando Victor la paga (nace el gasto variable «Comisiones de venta» en la
 *   misma sentencia) · anulada si la venta se cae antes del primer pago.
 * - Solo el dueño configura reglas y paga (`comisiones:configurar`). El
 *   vendedor ve únicamente las suyas (`finanzas:propias`, filtrado aquí, no en la UI).
 *
 * «Primer pago de la venta»: el primer cobro pagado de una suscripción nacida
 * de esa oportunidad (cualquier concepto) o, si no hay, un arranque o cuota de
 * la misma empresa creado después de abrir la oportunidad (las mensualidades
 * de un cliente viejo no liberan la comisión de una venta nueva). La empresa es
 * la de la oportunidad o, si no tiene (las del backfill), la de su persona.
 *
 * Tramos (28-dic-2026, spec-ventas-agentico §1.5): el % del arranque depende
 * del número de venta del vendedor (`numero`, el primero libre entre sus ventas
 * no anuladas) y queda fijo al ganar. El premio de las mensualidades: `premios.ts`.
 */
export const ESTADOS_COMISION = ["pactada", "por_pagar", "pagada", "anulada"] as const;
export type EstadoComision = (typeof ESTADOS_COMISION)[number];

/** % del arranque hasta la venta N.º `hasta`; el último tramo es abierto (`hasta: null`). */
export type Tramo = { hasta: number | null; pct: number };

export type Regla = {
  id: number;
  vendedor_id: number | null;
  vendedor: string | null;
  pct_arranque: string;
  pct_mensual: string;
  fijo_mensual_cop: string;
  meses_mensual: number;
  tramos: Tramo[] | null;
  meta_cop: string | null;
  pct_premio: string | null;
  vigente_desde: string;
  notas: string | null;
  creado_por: number | null;
  created_at: string;
};

/** Lo que se copia en la comisión. Sin regla creada, todo en 0 (así arranca el CRM). */
export type ReglaAplicada = { pct_arranque: number; pct_mensual: number; fijo_mensual_cop: number; meses_mensual: number };
export const REGLA_CERO: ReglaAplicada = { pct_arranque: 0, pct_mensual: 0, fijo_mensual_cop: 0, meses_mensual: 0 };

export type Comision = {
  id: number;
  vendedor_id: number;
  vendedor: string;
  oportunidad_id: number;
  oportunidad: string;
  empresa_id: number | null;
  empresa: string | null;
  moneda: Moneda;
  valor_arranque: string;
  valor_mensual: string;
  tasa_cop: string;
  base_arranque_cop: string;
  base_mensual_cop: string;
  regla_id: number | null;
  regla: ReglaAplicada;
  numero: number | null;
  valor_cop: string;
  estado: EstadoComision;
  cobro_id: number | null;
  primer_pago_at: string | null;
  por_pagar_at: string | null;
  pagada_at: string | null;
  gasto_id: number | null;
  anulada_motivo: string | null;
  pactada_at: string;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** El valor de la comisión: % del arranque + (% de la mensualidad + fijo) por los meses de la regla. */
export function calcularComision(regla: ReglaAplicada, baseArranqueCop: number, baseMensualCop: number): number {
  const arranque = (baseArranqueCop * regla.pct_arranque) / 100;
  const mensual = ((baseMensualCop * regla.pct_mensual) / 100 + regla.fijo_mensual_cop) * regla.meses_mensual;
  return r2(arranque + mensual);
}

/* ---------- Reglas ---------- */

/** La regla de un vendedor en un día: la suya más reciente ya vigente; si no tiene, la general. */
export async function reglaVigente(vendedorId: number, d: string): Promise<Regla | null> {
  const r = await sql<Regla>`
    SELECT g.*, g.vigente_desde::text AS vigente_desde, NULL AS vendedor FROM crm_comision_reglas g
    WHERE (g.vendedor_id = ${vendedorId} OR g.vendedor_id IS NULL) AND g.vigente_desde <= ${d}::date
    ORDER BY (g.vendedor_id IS NULL), g.vigente_desde DESC, g.id DESC LIMIT 1`;
  return r.rows[0] ?? null;
}

/** El % del arranque de la venta N.º `numero` con esta regla. */
export function pctDeVenta(g: Regla | null, numero: number): number {
  if (!g) return 0;
  return g.tramos?.find((t) => t.hasta === null || numero <= t.hasta)?.pct ?? Number(g.pct_arranque);
}

/** El número que tomaría la próxima venta: el primero libre (una anulada suelta el suyo). */
export async function siguienteVenta(vendedorId: number): Promise<number> {
  const r = await sql<{ n: number }>`
    WITH mias AS (SELECT numero FROM crm_comisiones WHERE vendedor_id = ${vendedorId} AND estado <> 'anulada')
    SELECT min(n)::int AS n FROM generate_series(1, (SELECT count(*) FROM mias) + 1) n WHERE n NOT IN (SELECT numero FROM mias)`;
  return r.rows[0].n;
}

const aplicada = (g: Regla | null, numero: number): ReglaAplicada =>
  g ? { pct_arranque: pctDeVenta(g, numero), pct_mensual: Number(g.pct_mensual), fijo_mensual_cop: Number(g.fijo_mensual_cop), meses_mensual: Number(g.meses_mensual) } : REGLA_CERO;

/** Dueño: todas. Vendedor: la general y las suyas (las ve, no las cambia). */
export async function listarReglas(actor: Actor): Promise<Regla[]> {
  const todas = puede(actor, "comisiones:configurar");
  if (!todas) exigir(actor, "finanzas:propias");
  const r = await sql<Regla>`
    SELECT g.*, g.vigente_desde::text AS vigente_desde, u.nombre AS vendedor FROM crm_comision_reglas g
    LEFT JOIN crm_usuarios u ON u.id = g.vendedor_id
    WHERE ${todas}::boolean OR g.vendedor_id IS NULL OR g.vendedor_id = ${actor.usuario.id}
    ORDER BY g.vigente_desde DESC, g.id DESC`;
  return r.rows;
}

function pct(v: unknown, campo: string): number {
  const n = monto(v ?? 0, campo) ?? 0;
  if (n > 100) throw new ErrorCrm(400, "campo_invalido", `${campo}: de 0 a 100.`, campo);
  return n;
}

function tramos(v: unknown): Tramo[] | null {
  if (v == null || v === "") return null;
  const mal = () => new ErrorCrm(400, "campo_invalido", "tramos: una lista de { hasta, pct } en orden, con el último sin tope (hasta: null).", "tramos");
  if (!Array.isArray(v) || v.length < 1 || v.length > 10) throw mal();
  let previo = 0;
  return v.map((t, i) => {
    const ultimo = i === v.length - 1;
    const hasta = t?.hasta ?? null;
    if (ultimo ? hasta !== null : !Number.isInteger(hasta) || hasta <= previo) throw mal();
    previo = hasta ?? previo;
    if (t?.pct == null || t.pct === "") throw mal();
    return { hasta, pct: pct(t.pct, "tramos") };
  });
}

/** Una regla nunca se edita: se crea otra con su fecha de vigencia. */
export async function crearRegla(actor: Actor, d: Record<string, unknown>, ahora = new Date()): Promise<Regla> {
  exigir(actor, "comisiones:configurar");
  const vendedorId = d.vendedor_id == null || d.vendedor_id === "" ? null : Number(d.vendedor_id);
  if (vendedorId !== null) {
    const v = await sql<{ rol: string }>`SELECT rol FROM crm_usuarios WHERE id = ${Number.isInteger(vendedorId) ? vendedorId : -1}`;
    if (v.rows[0]?.rol !== "vendedor") throw new ErrorCrm(400, "campo_invalido", "vendedor_id: un usuario con rol vendedor (o vacío para la regla general).", "vendedor_id");
  }
  const meses = d.meses_mensual == null || d.meses_mensual === "" ? 0 : Number(d.meses_mensual);
  if (!Number.isInteger(meses) || meses < 0 || meses > 36) throw new ErrorCrm(400, "campo_invalido", "meses_mensual: un entero de 0 a 36.", "meses_mensual");
  const desde = dia(d.vigente_desde, "vigente_desde") ?? diaColombia(null, ahora).dia;
  const notas = typeof d.notas === "string" && d.notas.trim() ? d.notas.trim().slice(0, 500) : null;
  const tr = tramos(d.tramos);
  const meta = monto(d.meta_cop || null, "meta_cop", { positivo: true });
  const premio = pct(d.pct_premio || 0, "pct_premio") || null;
  if ((meta === null) !== (premio === null)) throw new ErrorCrm(400, "campo_invalido", "La meta y el % del premio van juntos.", meta === null ? "meta_cop" : "pct_premio");
  const r = await sql<{ id: number }>`
    INSERT INTO crm_comision_reglas (vendedor_id, pct_arranque, pct_mensual, fijo_mensual_cop, meses_mensual, tramos, meta_cop, pct_premio, vigente_desde, notas, creado_por)
    VALUES (${vendedorId}, ${tr ? tr[0].pct : pct(d.pct_arranque, "pct_arranque")}, ${pct(d.pct_mensual, "pct_mensual")},
      ${monto(d.fijo_mensual_cop ?? 0, "fijo_mensual_cop") ?? 0}, ${meses}, ${tr && JSON.stringify(tr)}, ${meta}, ${premio}, ${desde}, ${notas}, ${actor.usuario.id})
    RETURNING id`;
  const g = (await sql<Regla>`
    SELECT g.*, g.vigente_desde::text AS vigente_desde, u.nombre AS vendedor FROM crm_comision_reglas g
    LEFT JOIN crm_usuarios u ON u.id = g.vendedor_id WHERE g.id = ${r.rows[0].id}`).rows[0];
  await auditar(actor, "crear", "regla_comision", g.id, null, g);
  return g;
}

/* ---------- Comisiones ---------- */

async function filas(where: { id?: number; vendedorId?: number | null; estado?: string | null; oportunidadId?: number }): Promise<Comision[]> {
  const r = await sql<Comision>`
    SELECT k.id, k.vendedor_id, u.nombre AS vendedor, k.oportunidad_id, o.titulo AS oportunidad, k.empresa_id, e.nombre AS empresa,
      k.moneda, k.valor_arranque, k.valor_mensual, k.tasa_cop, k.base_arranque_cop, k.base_mensual_cop, k.regla_id, k.regla, k.numero,
      k.valor_cop, k.estado, k.cobro_id, c.pagado_at AS primer_pago_at, k.por_pagar_at, k.pagada_at, g.id AS gasto_id,
      k.anulada_motivo, k.pactada_at
    FROM crm_comisiones k JOIN crm_usuarios u ON u.id = k.vendedor_id JOIN crm_oportunidades o ON o.id = k.oportunidad_id
    LEFT JOIN crm_empresas e ON e.id = k.empresa_id LEFT JOIN crm_cobros c ON c.id = k.cobro_id
    LEFT JOIN crm_gastos g ON g.comision_id = k.id
    WHERE (${where.id ?? null}::int IS NULL OR k.id = ${where.id ?? null})
      AND (${where.vendedorId ?? null}::int IS NULL OR k.vendedor_id = ${where.vendedorId ?? null})
      AND (${where.estado ?? null}::text IS NULL OR k.estado = ${where.estado ?? null})
      AND (${where.oportunidadId ?? null}::int IS NULL OR k.oportunidad_id = ${where.oportunidadId ?? null})
    ORDER BY k.pactada_at DESC, k.id DESC LIMIT 1000`;
  return r.rows;
}

/** Quien lee todas las finanzas ve todas; el vendedor, solo las suyas (lo demás no existe para él). */
function alcance(actor: Actor): number | null {
  if (puede(actor, "finanzas:leer")) return null;
  exigir(actor, "finanzas:propias");
  return actor.usuario.id;
}

export async function listarComisiones(actor: Actor, f: { vendedorId?: number | null; estado?: string | null } = {}): Promise<Comision[]> {
  const propio = alcance(actor);
  const estado = f.estado === "todas" ? null : (f.estado ?? null);
  if (estado && !(ESTADOS_COMISION as readonly string[]).includes(estado)) throw new ErrorCrm(400, "campo_invalido", `estado: ${ESTADOS_COMISION.join(", ")} o todas.`, "estado");
  return filas({ vendedorId: propio ?? f.vendedorId ?? null, estado });
}

export async function comisionPorId(actor: Actor | null, id: number): Promise<Comision> {
  const propio = actor ? alcance(actor) : null;
  const k = (await filas({ id }))[0];
  if (!k || (propio !== null && k.vendedor_id !== propio)) throw new ErrorCrm(404, "no_existe", `No hay comisión ${id}.`);
  return k;
}

/**
 * Pasa a «por pagar» las comisiones pactadas cuya venta ya tiene su primer
 * pago. Una sola sentencia y solo desde `pactada`: el webhook de Stripe dos
 * veces, o el webhook y el cron a la vez, la liberan una vez.
 */
export async function liberarComisiones(f: { empresaId?: number | null; oportunidadId?: number | null } = {}): Promise<number[]> {
  const r = await sql<{ id: number }>`
    UPDATE crm_comisiones k SET estado = 'por_pagar', cobro_id = x.cobro_id, por_pagar_at = NOW(), updated_at = NOW()
    FROM (
      SELECT DISTINCT ON (k2.id) k2.id AS comision_id, c.id AS cobro_id
      FROM crm_comisiones k2
      JOIN crm_oportunidades o ON o.id = k2.oportunidad_id
      LEFT JOIN crm_personas p ON p.id = o.persona_id
      JOIN crm_cobros c ON c.estado = 'pagado' AND (
        c.suscripcion_id IN (SELECT s.id FROM crm_suscripciones s WHERE s.oportunidad_id = o.id)
        OR (c.empresa_id = COALESCE(o.empresa_id, p.empresa_id) AND c.concepto IN ('arranque', 'cuota') AND c.created_at >= o.created_at)
      )
      WHERE k2.estado = 'pactada'
        AND (${f.empresaId ?? null}::int IS NULL OR COALESCE(o.empresa_id, p.empresa_id) = ${f.empresaId ?? null})
        AND (${f.oportunidadId ?? null}::int IS NULL OR o.id = ${f.oportunidadId ?? null})
      ORDER BY k2.id, c.pagado_at, c.id
    ) x
    WHERE k.id = x.comision_id AND k.estado = 'pactada'
    RETURNING k.id`;
  for (const { id } of r.rows) await auditar(null, "liberar", "comision", id, { estado: "pactada" }, { estado: "por_pagar" });
  return r.rows.map((x) => x.id);
}

/** Para los ganchos de pago: liberar nunca tumba el registro del pago. Lo que falle lo recoge el cron. */
export async function liberarSinFallar(f: { empresaId?: number | null }): Promise<void> {
  try {
    await liberarComisiones(f);
  } catch (e) {
    console.error("CRM: no se liberaron las comisiones", f, e);
  }
  try {
    await premiosAlDia();
  } catch (e) {
    console.error("CRM: no se calcularon los premios", f, e);
  }
}

/**
 * Al ganar: si el responsable es un vendedor, nace su comisión pactada con
 * la regla y la tasa de hoy. Idempotente (una por oportunidad); si había una
 * anulada (la venta se cayó y se volvió a ganar), se recalcula y revive.
 */
export async function pactarComision(actor: Actor | null, oportunidadId: number, ahora = new Date()): Promise<Comision | null> {
  const o = (await sql<{ etapa: string; responsable_id: number | null; rol: string | null; empresa_id: number | null; moneda: Moneda; valor_arranque: string | null; valor_mensual: string | null }>`
    SELECT o.etapa, o.responsable_id, u.rol, COALESCE(o.empresa_id, p.empresa_id) AS empresa_id, o.moneda, o.valor_arranque, o.valor_mensual
    FROM crm_oportunidades o LEFT JOIN crm_usuarios u ON u.id = o.responsable_id LEFT JOIN crm_personas p ON p.id = o.persona_id
    WHERE o.id = ${oportunidadId}`).rows[0];
  if (!o || o.etapa !== "ganado" || o.rol !== "vendedor" || !o.responsable_id) return null;
  const hoy = diaColombia(null, ahora).dia;
  const tasa = o.moneda === "COP" ? 1 : copPor(o.moneda, await tasasDelDia(hoy, {}, ahora));
  const g = await reglaVigente(o.responsable_id, hoy);
  const arr = Number(o.valor_arranque ?? 0);
  const men = Number(o.valor_mensual ?? 0);
  const baseArr = r2(arr * tasa);
  const baseMen = r2(men * tasa);
  // Dos ventas ganadas a la vez leen el mismo número: el índice único frena a
  // la segunda, que vuelve a intentar con el siguiente.
  for (let intento = 1; ; intento++) {
    const numero = await siguienteVenta(o.responsable_id);
    const regla = aplicada(g, numero);
    const valor = calcularComision(regla, baseArr, baseMen);
    try {
      const r = await sql<{ id: number }>`
        INSERT INTO crm_comisiones (vendedor_id, oportunidad_id, empresa_id, moneda, valor_arranque, valor_mensual, tasa_cop,
          base_arranque_cop, base_mensual_cop, regla_id, regla, numero, valor_cop)
        VALUES (${o.responsable_id}, ${oportunidadId}, ${o.empresa_id}, ${o.moneda}, ${arr}, ${men}, ${tasa}, ${baseArr}, ${baseMen},
          ${g?.id ?? null}, ${JSON.stringify(regla)}, ${numero}, ${valor})
        ON CONFLICT (oportunidad_id) DO UPDATE SET vendedor_id = EXCLUDED.vendedor_id, empresa_id = EXCLUDED.empresa_id,
          moneda = EXCLUDED.moneda, valor_arranque = EXCLUDED.valor_arranque, valor_mensual = EXCLUDED.valor_mensual,
          tasa_cop = EXCLUDED.tasa_cop, base_arranque_cop = EXCLUDED.base_arranque_cop, base_mensual_cop = EXCLUDED.base_mensual_cop,
          regla_id = EXCLUDED.regla_id, regla = EXCLUDED.regla, numero = EXCLUDED.numero, valor_cop = EXCLUDED.valor_cop, estado = 'pactada',
          anulada_motivo = NULL, pactada_at = NOW(), updated_at = NOW()
        WHERE crm_comisiones.estado = 'anulada'
        RETURNING id`;
      if (r.rows[0]) {
        await auditar(actor, "pactar", "comision", r.rows[0].id, null, { oportunidad_id: oportunidadId, numero, valor_cop: valor, regla_id: g?.id ?? null, regla });
        // Si el primer pago entró antes de marcarla ganada, queda por pagar ya.
        await liberarComisiones({ oportunidadId });
      }
      return (await filas({ oportunidadId }))[0] ?? null;
    } catch (e) {
      if ((e as { code?: string }).code !== "23505" || intento === 5) throw e;
    }
  }
}

/** La venta salió de «ganado» antes del primer pago: la comisión pactada se anula. Una ya liberada no se toca. */
export async function anularPorVentaCaida(actor: Actor | null, oportunidadId: number): Promise<void> {
  const r = await sql<{ id: number }>`
    UPDATE crm_comisiones SET estado = 'anulada', anulada_motivo = 'La venta salió de ganado antes del primer pago.', updated_at = NOW()
    WHERE oportunidad_id = ${oportunidadId} AND estado = 'pactada' RETURNING id`;
  for (const { id } of r.rows) await auditar(actor, "anular", "comision", id, { estado: "pactada" }, { estado: "anulada", motivo: "venta caída" });
}

/** El dueño anula a mano una comisión no pagada (p. ej. el cliente devolvió el dinero). */
export async function anularComision(actor: Actor, id: number, motivo: unknown): Promise<Comision> {
  exigir(actor, "comisiones:configurar");
  const m = typeof motivo === "string" ? motivo.trim().slice(0, 500) : "";
  if (!m) throw new ErrorCrm(400, "campo_requerido", "Di por qué se anula la comisión.", "motivo");
  const antes = await comisionPorId(actor, id);
  const r = await sql`
    UPDATE crm_comisiones SET estado = 'anulada', anulada_motivo = ${m}, cobro_id = NULL, por_pagar_at = NULL, updated_at = NOW()
    WHERE id = ${id} AND estado IN ('pactada', 'por_pagar') RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(409, "no_anulable", `Esta comisión está ${antes.estado}: solo se anula una pactada o por pagar.`);
  await auditar(actor, "anular", "comision", id, { estado: antes.estado, cobro_id: antes.cobro_id }, { estado: "anulada", motivo: m });
  return comisionPorId(actor, id);
}

/**
 * El dueño la paga: en UNA sentencia la comisión queda pagada y nace el gasto
 * variable «Comisiones de venta» (en COP, con la tasa EUR del día del pago).
 * Pagar dos veces no crea dos gastos: solo se paga desde `por_pagar` y el
 * gasto es único por comisión. Una comisión de 0 se cierra sin gasto.
 */
export async function pagarComision(actor: Actor, id: number, d: { fecha?: unknown; metodo?: unknown } = {}, ahora = new Date()): Promise<Comision> {
  exigir(actor, "comisiones:configurar");
  exigir(actor, "finanzas:escribir");
  const antes = await comisionPorId(actor, id);
  if (antes.estado !== "por_pagar") {
    throw new ErrorCrm(409, "no_por_pagar", antes.estado === "pactada" ? "Aún no entra el primer pago de esta venta: la comisión sigue pactada." : `Esta comisión ya está ${antes.estado}.`);
  }
  const hoy = diaColombia(null, ahora).dia;
  const fecha = dia(d.fecha, "fecha") ?? hoy;
  if (fecha > hoy) throw new ErrorCrm(400, "campo_invalido", "fecha no puede ser futura.", "fecha");
  const metodo = d.metodo == null || d.metodo === "" ? "transferencia" : String(d.metodo);
  if (!(METODOS_PAGO as readonly string[]).includes(metodo)) throw new ErrorCrm(400, "campo_invalido", `metodo: ${METODOS_PAGO.join(", ")}.`, "metodo");
  const pagadaAt = fecha === hoy ? ahora.toISOString() : `${fecha}T17:00:00.000Z`;

  if (Number(antes.valor_cop) === 0) {
    const r = await sql`UPDATE crm_comisiones SET estado = 'pagada', pagada_at = ${pagadaAt}, updated_at = NOW() WHERE id = ${id} AND estado = 'por_pagar' RETURNING id`;
    if (!r.rows[0]) throw new ErrorCrm(409, "no_por_pagar", "La comisión cambió mientras tanto. Recarga.");
  } else {
    const t = await tasasDelDia(fecha, {}, ahora);
    const r = await sql<{ id: number }>`
      WITH k AS (
        UPDATE crm_comisiones SET estado = 'pagada', pagada_at = ${pagadaAt}, updated_at = NOW()
        WHERE id = ${id} AND estado = 'por_pagar'
        RETURNING id, vendedor_id, oportunidad_id, empresa_id, valor_cop
      )
      INSERT INTO crm_gastos (fecha, proveedor, concepto, valor, moneda, tasa_eur, tasa_cop, empresa_id, recurrente, tipo, categoria, metodo, notas, creado_por, comision_id)
      SELECT ${fecha}, u.nombre, 'Comisión de venta: ' || o.titulo, k.valor_cop, 'COP', ${t.eur}, 1, k.empresa_id, FALSE, 'variable',
        'Comisiones de venta', ${metodo}, ${`Comisión N.º ${id}`}, ${actor.usuario.id}, k.id
      FROM k JOIN crm_usuarios u ON u.id = k.vendedor_id JOIN crm_oportunidades o ON o.id = k.oportunidad_id
      RETURNING id`;
    if (!r.rows[0]) throw new ErrorCrm(409, "no_por_pagar", "La comisión cambió mientras tanto. Recarga.");
  }
  const despues = await comisionPorId(actor, id);
  await auditar(actor, "pagar", "comision", id, { estado: "por_pagar" }, { estado: "pagada", pagada_at: pagadaAt, gasto_id: despues.gasto_id, valor_cop: despues.valor_cop });
  return despues;
}

/**
 * Para el cron diario: pacta las que faltan (si la tasa falló al ganar) y
 * libera las que ya tienen su primer pago (si el gancho del pago falló), y
 * pone al día los premios de las mensualidades.
 */
export async function ponerComisionesAlDia(ahora = new Date()): Promise<{ pactadas: number; liberadas: number; premios: number; errores: number }> {
  const faltan = await sql<{ id: number }>`
    SELECT o.id FROM crm_oportunidades o JOIN crm_usuarios u ON u.id = o.responsable_id
    WHERE o.etapa = 'ganado' AND u.rol = 'vendedor' AND NOT EXISTS (SELECT 1 FROM crm_comisiones k WHERE k.oportunidad_id = o.id)`;
  let pactadas = 0;
  let errores = 0;
  for (const { id } of faltan.rows) {
    try {
      if (await pactarComision(null, id, ahora)) pactadas++;
    } catch (e) {
      errores++;
      console.error("CRM: no se pactó la comisión de la oportunidad", id, e);
    }
  }
  const liberadas = (await liberarComisiones()).length;
  const premios = await premiosAlDia(ahora);
  return { pactadas, liberadas, premios, errores };
}
