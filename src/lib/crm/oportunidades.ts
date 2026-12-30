import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { auditar } from "./auditoria";
import { productoPorNombre } from "./catalogo";
import { type Etapa, ETAPAS_ABIERTAS, esEtapa, estaAbierta, normalizarEtapa, problemaDeCambio } from "./etapas";
import { exigir, puede } from "./guardia";
import { esOrigen, type MotivoPerdida, normalizarOrigen, type Origen, ORIGENES, textoMotivoPerdida } from "./listas-venta";

/**
 * Oportunidades de venta (spec §3, pestaña 5). Toda la escritura pasa por
 * aquí para que la UI, la API y el backfill apliquen las mismas reglas:
 * - abierta ⇒ próximo paso con fecha (también CHECK en la base);
 * - perdida ⇒ motivo de la lista cerrada (listas-venta.ts), con detalle si es «otro»;
 * - origen de la lista cerrada; lo escrito a mano que no encaja queda «otro» y su texto en `origen_detalle`;
 * - ganar exige `oportunidad:ganar`, que ningún agente tiene;
 * - cada cambio de etapa deja historial (para las métricas) y auditoría.
 */
export type Oportunidad = {
  id: number;
  titulo: string;
  empresa_id: number | null;
  empresa: string | null;
  persona_id: number | null;
  persona: string | null;
  etapa: Etapa;
  valor_arranque: string | null;
  valor_mensual: string | null;
  moneda: string;
  responsable_id: number | null;
  responsable: string | null;
  proximo_paso: string | null;
  proximo_paso_at: string | null;
  motivo_perdida: string | null;
  motivo_perdida_clave: MotivoPerdida | null;
  origen: Origen | null;
  /** El origen tal como llegó cuando no encajó en la lista. */
  origen_detalle: string | null;
  clave_legado: string | null;
  producto_id: number | null;
  /** Descuento del vendedor sobre la lista del arranque (descuentos.ts); null si el precio se fijó a mano. */
  descuento_pct: string | null;
  descuento_motivo: string | null;
  precio_lista_arranque: string | null;
  /** De la persona: para el mensaje sugerido y para saber si ya tenemos su correo. */
  correo: string | null;
  whatsapp: string | null;
  /** Cuándo entró a la etapa actual: el último cambio del historial (la migración del 6-dic no deja filas). */
  etapa_desde: string | null;
  created_at: string;
  updated_at: string;
};

export async function oportunidadPorId(id: number): Promise<Oportunidad | null> {
  const r = await sql<Oportunidad>`
    SELECT o.*, e.nombre AS empresa, p.nombre AS persona, u.nombre AS responsable, p.correo AS correo, p.whatsapp AS whatsapp,
      (SELECT max(h.at) FROM crm_etapas_historial h WHERE h.oportunidad_id = o.id) AS etapa_desde
    FROM crm_oportunidades o LEFT JOIN crm_empresas e ON e.id = o.empresa_id
    LEFT JOIN crm_personas p ON p.id = o.persona_id LEFT JOIN crm_usuarios u ON u.id = o.responsable_id
    WHERE o.id = ${id}`;
  return r.rows[0] ?? null;
}

export async function listarOportunidades(f: { etapa?: string | null; abiertas?: boolean; personaId?: number | null; vencenAntes?: string | null; vencenDesde?: string | null; deONadie?: number | null; limite?: number } = {}): Promise<Oportunidad[]> {
  f = { ...f, etapa: f.etapa ? String(normalizarEtapa(f.etapa)) : f.etapa };
  if (f.etapa && !esEtapa(f.etapa)) throw new ErrorCrm(400, "campo_invalido", "Etapa desconocida.", "etapa");
  const lim = Math.min(Math.max(f.limite ?? 500, 1), 1000);
  const r = await sql<Oportunidad>`
    SELECT o.*, e.nombre AS empresa, p.nombre AS persona, u.nombre AS responsable, p.correo AS correo, p.whatsapp AS whatsapp,
      (SELECT max(h.at) FROM crm_etapas_historial h WHERE h.oportunidad_id = o.id) AS etapa_desde
    FROM crm_oportunidades o LEFT JOIN crm_empresas e ON e.id = o.empresa_id
    LEFT JOIN crm_personas p ON p.id = o.persona_id LEFT JOIN crm_usuarios u ON u.id = o.responsable_id
    WHERE (${f.etapa ?? null}::text IS NULL OR o.etapa = ${f.etapa ?? null})
      AND (${f.abiertas ? ETAPAS_ABIERTAS : null}::text[] IS NULL OR o.etapa = ANY(${f.abiertas ? ETAPAS_ABIERTAS : null}::text[]))
      AND (${f.personaId ?? null}::int IS NULL OR o.persona_id = ${f.personaId ?? null})
      AND (${f.vencenAntes ?? null}::timestamptz IS NULL OR o.proximo_paso_at < ${f.vencenAntes ?? null})
      AND (${f.vencenDesde ?? null}::timestamptz IS NULL OR o.proximo_paso_at >= ${f.vencenDesde ?? null})
      AND (${f.deONadie ?? null}::int IS NULL OR o.responsable_id IS NULL OR o.responsable_id = ${f.deONadie ?? null})
    -- Con deONadie, lo suyo antes que lo de nadie: muchos leads sin responsable (los sincronizados de IG) no tapan los propios.
    ORDER BY COALESCE(o.responsable_id = ${f.deONadie ?? null}::int, FALSE) DESC, o.proximo_paso_at ASC NULLS LAST, o.id DESC LIMIT ${lim}`;
  return r.rows;
}

function monto(v: unknown, campo: string): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[.\s]/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n < 0) throw new ErrorCrm(400, "campo_invalido", `${campo} debe ser un número positivo (COP sin puntos: 2500000).`, campo);
  return n;
}

/** Fecha del próximo paso: «AAAA-MM-DD» se entiende como ese día a las 9:00 de Colombia. */
export function fechaPaso(v: string | null | undefined): string | null {
  if (!v) return null;
  const s = String(v).trim();
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T09:00:00-05:00` : s;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export type NuevaOportunidad = {
  titulo: string;
  /** Nombre en el catálogo. Sin él, el precio de lista que se cotiza es el de ServiNomic. */
  producto?: string | null;
  personaId?: number | null;
  empresaId?: number | null;
  etapa?: string;
  proximoPaso?: string | null;
  proximoPasoAt?: string | null;
  valorArranque?: unknown;
  valorMensual?: unknown;
  moneda?: string;
  responsableId?: number | null;
  origen?: string | null;
  claveLegado?: string | null;
  motivoPerdidaClave?: string | null;
  motivoPerdida?: string | null;
};

/** Origen a la lista; el texto original se guarda solo si no era ya una clave. */
function origenDe(v: string | null | undefined): { origen: Origen | null; detalle: string | null } {
  const origen = normalizarOrigen(v);
  const t = v?.trim() || null;
  return { origen, detalle: origen && t && !esOrigen(t) ? t.slice(0, 200) : null };
}

/** El motivo que se guarda: la etiqueta de la clave y el detalle. Solo se llama con la regla de etapa ya cumplida. */
const motivoDe = (a: string, clave: string | null | undefined, detalle: string | null | undefined) =>
  a === "perdido" ? { clave: clave as MotivoPerdida, texto: textoMotivoPerdida(clave as MotivoPerdida, detalle) } : { clave: null, texto: null };

/** Sin arranque escrito, la comisión del vendedor nacería en $0 y nadie se enteraría. Un 0 escrito sí vale: hay ventas sin arranque. */
async function exigirArranque(arranque: unknown, responsableId: number | null | undefined) {
  if ((arranque !== null && arranque !== undefined && arranque !== "") || !responsableId) return;
  const r = await sql<{ rol: string }>`SELECT rol FROM crm_usuarios WHERE id = ${responsableId}`;
  if (r.rows[0]?.rol === "vendedor") {
    throw new ErrorCrm(400, "falta_arranque", "Falta el arranque pactado, de ahí sale la comisión. Ponlo en «Descuento» (0 % es el precio de lista); si el producto no tiene precio, lo escribe Victor o Karen en «Editar».", "valor_arranque");
  }
}

export async function crearOportunidad(actor: Actor | null, d: NuevaOportunidad): Promise<Oportunidad> {
  const titulo = d.titulo?.trim();
  if (!titulo) throw new ErrorCrm(400, "campo_requerido", "La oportunidad necesita un título (p. ej. «ServiNomic para Limpia Express»).", "titulo");
  const etapa = normalizarEtapa(d.etapa ?? "nuevo") as Etapa;
  const at = fechaPaso(d.proximoPasoAt);
  const problema = problemaDeCambio({ a: etapa, proximoPaso: d.proximoPaso, proximoPasoAt: at, motivoPerdidaClave: d.motivoPerdidaClave, motivoPerdida: d.motivoPerdida });
  if (problema) throw new ErrorCrm(400, "regla_etapa", problema.mensaje, problema.campo);
  if (etapa === "ganado" && actor) exigir(actor, "oportunidad:ganar");
  if (etapa === "ganado") await exigirArranque(d.valorArranque, d.responsableId);
  const moneda = (d.moneda ?? "COP").toUpperCase();
  if (!["COP", "EUR", "USD"].includes(moneda)) throw new ErrorCrm(400, "campo_invalido", "Moneda: COP, EUR o USD.", "moneda");
  const motivo = motivoDe(etapa, d.motivoPerdidaClave, d.motivoPerdida);
  const o = origenDe(d.origen);
  const producto = d.producto ? await productoPorNombre(d.producto) : null;
  if (d.producto && !producto) throw new ErrorCrm(400, "sin_producto", `«${d.producto}» no está en el catálogo: créalo en Productos.`, "producto");

  const r = await sql<{ id: number }>`
    INSERT INTO crm_oportunidades (producto_id, titulo, persona_id, empresa_id, etapa, valor_arranque, valor_mensual, moneda,
      responsable_id, proximo_paso, proximo_paso_at, motivo_perdida, motivo_perdida_clave, origen, origen_detalle, clave_legado)
    VALUES (${producto?.id ?? null}, ${titulo}, ${d.personaId ?? null}, ${d.empresaId ?? null}, ${etapa}, ${monto(d.valorArranque, "valor_arranque")},
      ${monto(d.valorMensual, "valor_mensual")}, ${moneda}, ${d.responsableId ?? null}, ${d.proximoPaso?.trim() || null}, ${at},
      ${motivo.texto}, ${motivo.clave}, ${o.origen}, ${o.detalle}, ${d.claveLegado ?? null})
    ON CONFLICT (clave_legado) DO NOTHING
    RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(409, "duplicada", `Ya hay una oportunidad para ${d.claveLegado}.`);
  const id = r.rows[0].id;
  await sql`INSERT INTO crm_etapas_historial (oportunidad_id, de, a, usuario_id) VALUES (${id}, NULL, ${etapa}, ${actor?.usuario.id ?? null})`;
  const creada = (await oportunidadPorId(id))!;
  await auditar(actor, "crear", "oportunidad", id, null, creada);
  if (etapa === "ganado") {
    try {
      const { pactarComision } = await import("./comisiones");
      await pactarComision(actor, id);
    } catch (e) {
      console.error("CRM: no se pactó la comisión de la oportunidad", id, e);
    }
  }
  return creada;
}

/** Los drivers devuelven TIMESTAMPTZ como Date aunque el tipo diga string: se compara siempre en ISO. */
const iso = (v: unknown): string | null => (v ? new Date(v as string).toISOString() : null);

export type Movimiento = { a: string; proximoPaso?: string | null; proximoPasoAt?: string | null; motivoPerdidaClave?: string | null; motivoPerdida?: string | null };

/**
 * Cambia la etapa. El UPDATE exige que la etapa siga siendo la leída: si dos
 * personas mueven a la vez, la segunda recibe 409 en vez de pisar a la primera
 * y dejar el historial mintiendo.
 */
export async function moverEtapa(actor: Actor | null, id: number, m: Movimiento): Promise<Oportunidad> {
  const antes = await oportunidadPorId(id);
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay oportunidad ${id}.`);
  const a = normalizarEtapa(m.a) as Etapa;
  const abierta = esEtapa(a) && estaAbierta(a);
  // Si no manda próximo paso al moverla entre abiertas, se conserva el que tenía.
  const paso = abierta ? (m.proximoPaso?.trim() || antes.proximo_paso) : (m.proximoPaso?.trim() || null);
  const at = abierta ? (fechaPaso(m.proximoPasoAt) ?? (m.proximoPasoAt ? null : iso(antes.proximo_paso_at))) : fechaPaso(m.proximoPasoAt);
  const problema = problemaDeCambio({ a, proximoPaso: paso, proximoPasoAt: at, motivoPerdidaClave: m.motivoPerdidaClave, motivoPerdida: m.motivoPerdida });
  if (problema) throw new ErrorCrm(400, "regla_etapa", problema.mensaje, problema.campo);
  const motivo = motivoDe(a, m.motivoPerdidaClave, m.motivoPerdida);
  if (a === "ganado" && actor) exigir(actor, "oportunidad:ganar");
  if (a === "ganado" && antes.etapa !== "ganado") await exigirArranque(antes.valor_arranque, antes.responsable_id);
  if (a === antes.etapa && paso === antes.proximo_paso && at === iso(antes.proximo_paso_at)) return antes;

  const r = await sql`
    UPDATE crm_oportunidades SET etapa = ${a}, proximo_paso = ${paso}, proximo_paso_at = ${at},
      motivo_perdida = ${motivo.texto}, motivo_perdida_clave = ${motivo.clave}, updated_at = NOW()
    WHERE id = ${id} AND etapa = ${antes.etapa} RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(409, "cambio_concurrente", "Alguien movió esta oportunidad mientras tanto. Recarga y vuelve a intentar.");
  if (a !== antes.etapa) {
    await sql`INSERT INTO crm_etapas_historial (oportunidad_id, de, a, usuario_id) VALUES (${id}, ${antes.etapa}, ${a}, ${actor?.usuario.id ?? null})`;
  }
  const despues = (await oportunidadPorId(id))!;
  await auditar(actor, a !== antes.etapa ? "mover_etapa" : "proximo_paso", "oportunidad", id, antes, despues);
  // Ganada con contrato firmado: nace la suscripción (spec §10). Sin contrato no pasa nada.
  if (a === "ganado" && antes.etapa !== "ganado") {
    try {
      const { suscripcionDesdeGanada } = await import("./suscripciones");
      await suscripcionDesdeGanada(actor, id);
    } catch (e) {
      console.error("CRM: no se creó la suscripción de la oportunidad", id, e);
    }
    // Y su proyecto con el arranque (spec §10, fase 2). Va después para enlazar la suscripción si nació.
    try {
      const { proyectoDesdeGanada } = await import("./proyectos");
      await proyectoDesdeGanada(actor, id);
    } catch (e) {
      console.error("CRM: no se creó el proyecto de la oportunidad", id, e);
    }
    // Venta de un vendedor: su comisión queda pactada (spec-vendedor §5.1). Si falla (la tasa), la pacta el cron.
    try {
      const { pactarComision } = await import("./comisiones");
      await pactarComision(actor, id);
    } catch (e) {
      console.error("CRM: no se pactó la comisión de la oportunidad", id, e);
    }
  }
  // Salió de ganado antes del primer pago: la comisión pactada se anula. Aquí no se traga el error:
  // una comisión viva de una venta caída se pagaría.
  if (antes.etapa === "ganado" && a !== "ganado") {
    const { anularPorVentaCaida } = await import("./comisiones");
    await anularPorVentaCaida(actor, id);
  }
  return despues;
}

/** Solo el próximo paso, sin tocar la etapa. */
export async function fijarProximoPaso(actor: Actor | null, id: number, paso: string, fecha: string): Promise<Oportunidad> {
  const o = await oportunidadPorId(id);
  if (!o) throw new ErrorCrm(404, "no_existe", `No hay oportunidad ${id}.`);
  if (!estaAbierta(o.etapa)) throw new ErrorCrm(400, "regla_etapa", `Está ${o.etapa}: muévela a una etapa abierta para darle próximo paso.`, "etapa");
  return moverEtapa(actor, id, { a: o.etapa, proximoPaso: paso, proximoPasoAt: fecha });
}

export type CambiosOportunidad = { titulo?: string; valorArranque?: unknown; valorMensual?: unknown; moneda?: string; responsableId?: number | null; personaId?: number | null; empresaId?: number | null; origen?: string | null };

export async function editarOportunidad(actor: Actor, id: number, c: CambiosOportunidad): Promise<Oportunidad> {
  const antes = await oportunidadPorId(id);
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay oportunidad ${id}.`);
  const titulo = c.titulo !== undefined ? c.titulo.trim() : antes.titulo;
  if (!titulo) throw new ErrorCrm(400, "campo_requerido", "El título no puede quedar vacío.", "titulo");
  const arr = "valorArranque" in c ? monto(c.valorArranque, "valor_arranque") : antes.valor_arranque;
  const men = "valorMensual" in c ? monto(c.valorMensual, "valor_mensual") : antes.valor_mensual;
  const moneda = (c.moneda ?? antes.moneda).toUpperCase();
  if (!["COP", "EUR", "USD"].includes(moneda)) throw new ErrorCrm(400, "campo_invalido", "Moneda: COP, EUR o USD.", "moneda");
  // La comisión es del responsable al ganar: sin `ventas:asignar` (el vendedor) solo se toma un lead sin responsable, para uno mismo.
  if ("responsableId" in c && (c.responsableId ?? null) !== antes.responsable_id && !puede(actor, "ventas:asignar")
    && !(antes.responsable_id === null && c.responsableId === actor.usuario.id)) {
    throw new ErrorCrm(403, "sin_permiso", "El responsable de un lead lo cambia Victor (de él depende la comisión). Puedes tomar un lead que no tenga responsable.", "responsable_id");
  }
  // Origen editado a mano: solo de la lista (el texto libre es de lo que llega solo).
  if ("origen" in c && c.origen != null && c.origen !== "" && !esOrigen(c.origen)) {
    throw new ErrorCrm(400, "campo_invalido", `origen: ${Object.keys(ORIGENES).join(", ")}.`, "origen");
  }
  const origen = "origen" in c ? (c.origen || null) as Origen | null : antes.origen;
  await sql`
    UPDATE crm_oportunidades SET titulo = ${titulo}, valor_arranque = ${arr}, valor_mensual = ${men}, moneda = ${moneda},
      origen = ${origen}, origen_detalle = ${"origen" in c ? null : antes.origen_detalle},
      responsable_id = ${"responsableId" in c ? (c.responsableId ?? null) : antes.responsable_id},
      persona_id = ${"personaId" in c ? (c.personaId ?? null) : antes.persona_id},
      empresa_id = ${"empresaId" in c ? (c.empresaId ?? null) : antes.empresa_id},
      -- Un arranque fijado a mano ya no es «lista menos descuento».
      descuento_pct = CASE WHEN valor_arranque IS DISTINCT FROM ${arr}::numeric THEN NULL ELSE descuento_pct END,
      descuento_motivo = CASE WHEN valor_arranque IS DISTINCT FROM ${arr}::numeric THEN NULL ELSE descuento_motivo END,
      updated_at = NOW()
    WHERE id = ${id}`;
  const despues = (await oportunidadPorId(id))!;
  await auditar(actor, "editar", "oportunidad", id, antes, despues);
  return despues;
}

export async function historialDe(id: number) {
  const r = await sql<{ de: string | null; a: string; at: string; usuario: string | null }>`
    SELECT h.de, h.a, h.at, u.nombre AS usuario FROM crm_etapas_historial h LEFT JOIN crm_usuarios u ON u.id = h.usuario_id
    WHERE h.oportunidad_id = ${id} ORDER BY h.at, h.id`;
  return r.rows;
}
