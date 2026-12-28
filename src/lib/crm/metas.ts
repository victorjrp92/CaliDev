import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { auditar } from "./auditoria";
import { limitesMes } from "./finanzas";
import { puede } from "./guardia";
import {
  DIAS_PREPARAR, MES_OK, type Medida, medidaDe, MEDIDAS, mesMas, METAS_EJEMPLO, nombreDelMes, type PasoPlan, planDe,
  PROCESOS_META, RECORDATORIOS, ritmo, type Ritmo,
} from "./metas-reglas";
import { tableroClientes } from "./tablero";
import { asignable, crearTarea, type Tarea } from "./tareas";

/**
 * Metas del mes: un resultado con número por proceso, y las tareas que lo
 * empujan (`crm_tareas.meta_id`). El avance se lee de la base cada vez; en
 * `actual` solo se guarda lo que se escribe a mano y la última foto de lo que
 * no se puede reconstruir después (clientes en riesgo).
 */
export type Meta = {
  id: number;
  mes: string;
  proceso: string;
  nombre: string;
  medida: string;
  unidad: string | null;
  objetivo: number;
  /** El objetivo con el que empezó el mes. */
  planeado: number;
  actual: number | null;
  responsable_id: number | null;
  responsable: string | null;
  /** Cada cuántos días se recuerda; 0 = nunca. */
  recordar_cada: number;
};
export type TareaMeta = Pick<Tarea, "id" | "titulo" | "area" | "estado" | "asignada_a" | "asignada" | "vence_at" | "etapa" | "etapa_at" | "created_at">;
export type MetaConAvance = Meta & Ritmo & { tareas: TareaMeta[]; plan: PasoPlan[] };

type Fila = Omit<Meta, "objetivo" | "planeado" | "actual"> & { objetivo: string; planeado: string | null; actual: string | null };
const leer = (f: Fila): Meta => ({
  id: f.id, mes: f.mes, proceso: f.proceso, nombre: f.nombre, medida: f.medida, unidad: f.unidad, objetivo: Number(f.objetivo), planeado: Number(f.planeado ?? f.objetivo),
  actual: f.actual === null ? null : Number(f.actual), responsable_id: f.responsable_id, responsable: f.responsable, recordar_cada: f.recordar_cada,
});

export const mesActual = (ahora = new Date()) => diaColombia(null, ahora).dia.slice(0, 7);

async function metaPorId(id: number): Promise<Meta> {
  const r = await sql<Fila>`SELECT m.*, u.nombre AS responsable FROM crm_metas m LEFT JOIN crm_usuarios u ON u.id = m.responsable_id WHERE m.id = ${id} AND m.archivada_at IS NULL`;
  if (!r.rows[0]) throw new ErrorCrm(404, "no_existe", `No hay meta ${id}.`);
  return leer(r.rows[0]);
}

/** Las metas de esos meses, sin su avance. Sirve para elegir a cuál apunta una tarea. */
export async function metasDe(meses: string[]): Promise<Meta[]> {
  const r = await sql<Fila>`
    SELECT m.*, u.nombre AS responsable FROM crm_metas m LEFT JOIN crm_usuarios u ON u.id = m.responsable_id
    WHERE m.mes = ANY(${meses}) AND m.archivada_at IS NULL ORDER BY m.mes, m.id`;
  return r.rows.map(leer);
}

/** El dato de una meta según lo que registra el CRM; null si no se conoce. */
async function valor(actor: Actor, m: Meta, ahora: Date): Promise<number | null> {
  const l = limitesMes(m.mes);
  const uno = async (q: Promise<{ rows: { n: string | number | null }[] }>) => Number((await q).rows[0]?.n ?? 0);
  const d = medidaDe(m.medida);
  if (d?.porTarea) {
    // Una tarea que empuja otra meta del mismo proceso no cuenta para esta.
    return uno(sql`
      SELECT COUNT(*) AS n FROM crm_tareas t LEFT JOIN crm_metas o ON o.id = t.meta_id
      WHERE t.area = ${d.porTarea} AND t.estado = 'hecha' AND NOT t.recordatorio AND t.cerrada_at >= ${l.desde} AND t.cerrada_at < ${l.hasta}
        AND (t.meta_id IS NULL OR t.meta_id = ${m.id} OR o.proceso <> t.area)`);
  }
  switch (m.medida) {
    case "cierres":
      return uno(sql`
        SELECT COUNT(DISTINCT h.oportunidad_id) AS n FROM crm_etapas_historial h JOIN crm_oportunidades o ON o.id = h.oportunidad_id
        WHERE h.a = 'ganado' AND o.etapa = 'ganado' AND h.at >= ${l.desde} AND h.at < ${l.hasta}`);
    case "propuestas":
      return uno(sql`SELECT COUNT(DISTINCT oportunidad_id) AS n FROM crm_etapas_historial WHERE a = 'propuesta' AND at >= ${l.desde} AND at < ${l.hasta}`);
    case "cobrado":
      return uno(sql`SELECT ROUND(SUM(valor * tasa_cop)) AS n FROM crm_cobros WHERE estado = 'pagado' AND pagado_at >= ${l.desde} AND pagado_at < ${l.hasta}`);
    case "en_riesgo":
      if (m.mes < mesActual(ahora)) return m.actual;
      return (await tableroClientes(actor, ahora)).find((c) => c.clave === "en_riesgo")?.tarjetas.length ?? 0;
    default:
      return m.actual ?? 0;
  }
}

/** ¿Puede ver el dato con que se mide? */
export const visible = (actor: Actor, d: Medida | null) => !d?.permiso || puede(actor, d.permiso);

/** Las metas del mes con su avance, su indicación, sus tareas y el plan que falta. Las que piden un dato que el actor no puede ver no salen. */
export async function metasDelMes(actor: Actor, mes: string, ahora = new Date()): Promise<MetaConAvance[]> {
  if (!MES_OK.test(mes)) throw new ErrorCrm(400, "campo_invalido", "Mes: AAAA-MM.", "mes");
  const metas = (await metasDe([mes])).filter((m) => visible(actor, medidaDe(m.medida)));
  const tareas = await sql<TareaMeta & { meta_id: number }>`
    SELECT t.id, t.titulo, t.area, t.estado, t.asignada_a, u.nombre AS asignada, t.vence_at, t.etapa, t.etapa_at, t.created_at, t.meta_id
    FROM crm_tareas t LEFT JOIN crm_usuarios u ON u.id = t.asignada_a
    WHERE t.meta_id = ANY(${metas.map((m) => m.id)}::int[]) AND NOT t.recordatorio AND t.estado <> 'cancelada'
    ORDER BY t.estado, t.vence_at NULLS LAST, t.id`;
  const hoy = diaColombia(null, ahora).dia;
  const salida: MetaConAvance[] = [];
  for (const m of metas) {
    const actual = await valor(actor, m, ahora);
    const suyas = tareas.rows.filter((t) => t.meta_id === m.id);
    salida.push({ ...m, actual, ...ritmo(m, actual, hoy), tareas: suyas, plan: planDe(m, actual, suyas, hoy) });
  }
  return salida;
}

/* ---------- Crear, editar, archivar ---------- */

export type DatosMeta = { mes?: string; proceso?: string; nombre?: string; medida?: string; unidad?: string | null; objetivo?: number; actual?: number | null; responsableId?: number | null; recordarCada?: number };

function validar(d: Required<Pick<DatosMeta, "mes" | "proceso" | "nombre" | "medida" | "objetivo" | "recordarCada">> & { actual?: number | null }) {
  const mal = (campo: string, mensaje: string) => new ErrorCrm(400, "campo_invalido", mensaje, campo);
  if (!MES_OK.test(d.mes)) throw mal("mes", "Mes: AAAA-MM.");
  if (!d.nombre.trim()) throw mal("nombre", "La meta necesita un nombre.");
  if (!PROCESOS_META.some((p) => p.clave === d.proceso)) throw mal("proceso", `Proceso: ${PROCESOS_META.map((p) => p.clave).join(", ")}.`);
  const m = medidaDe(d.medida);
  if (!m) throw mal("medida", `Medida: ${MEDIDAS.map((x) => x.clave).join(", ")}.`);
  if (m.proceso && m.proceso !== d.proceso) throw mal("medida", `«${m.nombre}» se mide en el proceso ${m.proceso}.`);
  const tope = 1e12;
  if (!Number.isFinite(d.objetivo) || d.objetivo > tope || (m.sentido === "maximo" ? d.objetivo < 0 : d.objetivo <= 0)) throw mal("objetivo", m.sentido === "maximo" ? "El objetivo no puede ser negativo." : "El objetivo debe ser mayor que cero.");
  if (m.clave !== "manual" && !Number.isInteger(d.objetivo)) throw mal("objetivo", "El objetivo debe ser un número entero.");
  if (d.actual != null && (!Number.isFinite(d.actual) || d.actual < 0 || d.actual > tope)) throw mal("actual", "El avance debe ser un número de cero en adelante.");
  if (!RECORDATORIOS.some((r) => r.dias === d.recordarCada)) throw mal("recordar_cada", "Recordar cada 0 (nunca), 1, 3 o 7 días.");
  return m;
}

export async function crearMeta(actor: Actor, d: DatosMeta): Promise<Meta> {
  const v = { mes: d.mes ?? "", proceso: d.proceso ?? "", nombre: d.nombre ?? "", medida: d.medida ?? "", objetivo: d.objetivo ?? NaN, recordarCada: d.recordarCada ?? 7, actual: d.actual };
  const m = validar(v);
  if (v.mes < mesActual()) throw new ErrorCrm(400, "campo_invalido", "Ese mes ya pasó.", "mes");
  const manual = m.clave === "manual";
  const r = await sql<{ id: number }>`
    INSERT INTO crm_metas (mes, proceso, nombre, medida, unidad, objetivo, planeado, actual, responsable_id, recordar_cada, creada_por)
    VALUES (${v.mes}, ${v.proceso}, ${v.nombre.trim()}, ${v.medida}, ${manual ? d.unidad?.trim() || null : null}, ${v.objetivo}, ${v.objetivo}, ${manual ? (d.actual ?? 0) : null},
            ${await asignable(d.responsableId)}, ${v.recordarCada}, ${actor.usuario.id}) RETURNING id`;
  const meta = await metaPorId(r.rows[0].id);
  await auditar(actor, "crear", "meta", meta.id, null, meta);
  return meta;
}

/** Cambia solo lo que venga. `actual` solo se escribe en las metas manuales: las demás se miden solas. */
export async function editarMeta(actor: Actor, id: number, d: DatosMeta): Promise<Meta> {
  const antes = await metaPorId(id);
  const v = {
    mes: antes.mes, proceso: d.proceso ?? antes.proceso, nombre: d.nombre ?? antes.nombre, medida: d.medida ?? antes.medida,
    objetivo: d.objetivo ?? antes.objetivo, recordarCada: d.recordarCada ?? antes.recordar_cada, actual: d.actual,
  };
  const manual = validar(v).clave === "manual";
  if (d.actual != null && !manual) throw new ErrorCrm(400, "regla_meta", "El avance de esta meta se mide solo; no se escribe a mano.", "actual");
  const responsable = d.responsableId === undefined || d.responsableId === antes.responsable_id ? antes.responsable_id : await asignable(d.responsableId);
  const actual = manual ? (d.actual ?? (antes.medida === "manual" ? antes.actual : 0)) : v.medida === antes.medida ? antes.actual : null;
  const unidad = manual ? (d.unidad === undefined ? antes.unidad : d.unidad?.trim() || null) : null;
  // Mientras el mes no empiece se está planeando; medir otra cosa también es planear de nuevo.
  const planeado = antes.mes > mesActual() || v.medida !== antes.medida ? v.objetivo : antes.planeado;
  await sql`
    UPDATE crm_metas SET proceso = ${v.proceso}, nombre = ${v.nombre.trim()}, medida = ${v.medida}, unidad = ${unidad}, objetivo = ${v.objetivo}, planeado = ${planeado},
      actual = ${actual}, responsable_id = ${responsable}, recordar_cada = ${v.recordarCada}, updated_at = NOW() WHERE id = ${id}`;
  const despues = await metaPorId(id);
  await auditar(actor, "editar", "meta", id, antes, despues);
  return despues;
}

/** La quita del mes. Sus tareas abiertas quedan sin meta; lo hecho conserva a cuál apuntó. */
export async function archivarMeta(actor: Actor, id: number): Promise<void> {
  const antes = await metaPorId(id);
  await sql`UPDATE crm_metas SET archivada_at = NOW() WHERE id = ${id}`;
  await sql`UPDATE crm_tareas SET estado = 'cancelada', cerrada_at = NOW() WHERE meta_id = ${id} AND recordatorio AND estado = 'abierta'`;
  await sql`UPDATE crm_tareas SET meta_id = NULL WHERE meta_id = ${id} AND estado = 'abierta'`;
  await auditar(actor, "archivar", "meta", id, antes, null);
}

/* ---------- Plan, copia y cierre de mes ---------- */

/** Crea las tareas del plan (con los títulos y fechas que la persona dejó) ya unidas a la meta. */
export async function crearPlan(actor: Actor, id: number, pasos: PasoPlan[]): Promise<Tarea[]> {
  const m = await metaPorId(id);
  if (!pasos.length || pasos.length > 31) throw new ErrorCrm(400, "campo_invalido", "El plan lleva entre 1 y 31 tareas.", "pasos");
  for (const p of pasos) {
    if (!p.titulo.trim() || p.titulo.length > 300) throw new ErrorCrm(400, "campo_invalido", "Cada tarea necesita un título de hasta 300 caracteres.", "pasos");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.vence) || Number.isNaN(Date.parse(p.vence))) throw new ErrorCrm(400, "campo_invalido", "Cada tarea necesita su fecha: AAAA-MM-DD.", "pasos");
  }
  const creadas: Tarea[] = [];
  for (const p of pasos) creadas.push(await crearTarea(actor, { titulo: p.titulo, area: m.proceso, asignadaA: m.responsable_id ?? actor.usuario.id, venceAt: p.vence, metaId: m.id }));
  return creadas;
}

/** La misma meta en otro mes: la que ya exista, o una copia con el avance en cero. */
async function copiaEn(actor: Actor, m: Meta, mes: string): Promise<Meta> {
  const ya = (await metasDe([mes])).find((x) => x.proceso === m.proceso && x.medida === m.medida && x.nombre === m.nombre);
  if (ya) return ya;
  const activo = m.responsable_id ? (await sql`SELECT 1 FROM crm_usuarios WHERE id = ${m.responsable_id} AND activo`).rows.length > 0 : false;
  return crearMeta(actor, { ...m, mes, actual: undefined, responsableId: activo ? m.responsable_id : null, recordarCada: m.recordar_cada });
}

/** Planear de una vez: la misma meta en los `meses` siguientes. */
export async function repetirMeta(actor: Actor, id: number, meses: number): Promise<Meta[]> {
  if (!Number.isInteger(meses) || meses < 0 || meses > 11) throw new ErrorCrm(400, "campo_invalido", "repetir: entre 0 y 11 meses más.", "repetir");
  const m = await metaPorId(id);
  const r: Meta[] = [];
  for (let i = 1; i <= meses; i++) r.push(await copiaEn(actor, m, mesMas(m.mes, i)));
  return r;
}

/** Llena un mes con las metas de otro, o con las de ejemplo. Repetirlo no duplica. */
export async function copiarMetas(actor: Actor, d: { mes: string; desde: string }): Promise<Meta[]> {
  if (!MES_OK.test(d.mes) || d.mes < mesActual()) throw new ErrorCrm(400, "campo_invalido", "Elige el mes actual o uno que venga (AAAA-MM).", "mes");
  if (d.desde !== "ejemplo" && !MES_OK.test(d.desde)) throw new ErrorCrm(400, "campo_invalido", "desde: un mes AAAA-MM o «ejemplo».", "desde");
  const base: Meta[] = d.desde === "ejemplo"
    ? METAS_EJEMPLO.map((e) => ({ ...e, planeado: e.objetivo, id: 0, mes: d.mes, unidad: null, actual: null, responsable_id: actor.usuario.id, responsable: null, recordar_cada: 7 }))
    : await metasDe([d.desde]);
  if (!base.length) throw new ErrorCrm(400, "regla_meta", `No hay metas en ${d.desde}.`, "desde");
  const r: Meta[] = [];
  for (const m of base) r.push(await copiaEn(actor, m, d.mes));
  return r;
}

/** Cierre de mes: lo que quedó abierto pasa a la misma meta del mes siguiente (o del actual, si ya pasaron varios). */
export async function pasarPendientes(actor: Actor, id: number, ahora = new Date()): Promise<{ meta: Meta; tareas: number }> {
  const m = await metaPorId(id);
  const sig = mesMas(m.mes, 1);
  const destino = await copiaEn(actor, m, sig > mesActual(ahora) ? sig : mesActual(ahora));
  const r = await sql<{ id: number }>`UPDATE crm_tareas SET meta_id = ${destino.id} WHERE meta_id = ${id} AND estado = 'abierta' AND NOT recordatorio RETURNING id`;
  await auditar(actor, "pasar_pendientes", "meta", id, { meta_id: id }, { meta_id: destino.id, tareas: r.rows.map((t) => t.id) });
  return { meta: destino, tareas: r.rows.length };
}

/* ---------- Recordatorios ---------- */

/**
 * Un recordatorio es una tarea del día en «Hoy» que dice cuánto falta y a qué
 * ritmo. Cada meta tiene como mucho uno abierto (índice único) y su texto se
 * pone al día. Se retira cuando la meta se cumple o el mes pasa. Desde unos
 * días antes, las del mes que viene recuerdan dejar listo el plan.
 */
export async function recordarMetas(actor: Actor, ahora = new Date()): Promise<{ creados: number }> {
  const { dia, hasta } = diaColombia(null, ahora);
  const mes = dia.slice(0, 7);
  const prox = mesMas(mes, 1);
  const cerca = Date.parse(`${prox}-01T00:00:00Z`) - Date.parse(`${dia}T00:00:00Z`) <= DIAS_PREPARAR * 864e5;
  await sql`
    UPDATE crm_tareas t SET estado = 'cancelada', cerrada_at = NOW() FROM crm_metas m
    WHERE m.id = t.meta_id AND t.recordatorio AND t.estado = 'abierta' AND (m.mes < ${mes} OR m.archivada_at IS NOT NULL)`;

  let creados = 0;
  for (const m of await metasDelMes(actor, mes, ahora).then(async (x) => (cerca ? [...x, ...(await metasDelMes(actor, prox, ahora))] : x))) {
    if (m.medida === "en_riesgo") await sql`UPDATE crm_metas SET actual = ${m.actual} WHERE id = ${m.id}`;
    // Con el plan ya armado no hay nada que preparar antes de que empiece el mes.
    const sobra = m.recordar_cada === 0 || m.estado === "cumplida" || (m.estado === "por_empezar" && m.tareas.length > 0);
    if (sobra) {
      await sql`UPDATE crm_tareas SET estado = 'cancelada', cerrada_at = NOW() WHERE meta_id = ${m.id} AND recordatorio AND estado = 'abierta'`;
      continue;
    }
    // Las tareas las lee todo el equipo, también quien no ve Finanzas: ese recordatorio va sin cifras.
    const indicacion = medidaDe(m.medida)?.permiso === "finanzas:leer" ? "Mira cómo va en Metas." : m.indicacion;
    const titulo = `Meta de ${nombreDelMes(m.mes)}: ${m.nombre}. ${indicacion}${m.estado === "por_empezar" ? " Deja listo el plan." : ""}`.slice(0, 300);
    const abierto = await sql`UPDATE crm_tareas SET titulo = ${titulo}, asignada_a = COALESCE(asignada_a, ${m.responsable_id}) WHERE meta_id = ${m.id} AND recordatorio AND estado = 'abierta' RETURNING id`;
    if (abierto.rows[0]) continue;
    const vence = new Date(hasta.getTime() - 60e3).toISOString();
    const desde = new Date(hasta.getTime() - m.recordar_cada * 864e5).toISOString(); // en días de calendario
    const r = await sql<{ id: number }>`
      INSERT INTO crm_tareas (titulo, area, asignada_a, vence_at, meta_id, recordatorio, created_at)
      SELECT ${titulo}, 'general', ${m.responsable_id}::int, ${vence}::timestamptz, ${m.id}::int, TRUE, ${ahora.toISOString()}::timestamptz
      WHERE NOT EXISTS (SELECT 1 FROM crm_tareas WHERE meta_id = ${m.id} AND recordatorio AND created_at >= ${desde}::timestamptz)
      ON CONFLICT DO NOTHING RETURNING id`;
    if (r.rows[0]) {
      creados++;
      await auditar(null, "crear", "tarea", r.rows[0].id, null, { titulo, meta_id: m.id, recordatorio: true });
    }
  }
  return { creados };
}

/** Como mucho una vez cada `cadaSeg`. Se llama al abrir Hoy y Metas; con 0 corre siempre (al cambiar una meta). */
export async function recordarMetasSiToca(actor: Actor, cadaSeg = 1800): Promise<void> {
  await sql`INSERT INTO crm_procesos (clave) VALUES ('metas') ON CONFLICT DO NOTHING`;
  const turno = await sql`
    UPDATE crm_procesos SET ultimo_at = NOW() WHERE clave = 'metas'
      AND (ultimo_at IS NULL OR ultimo_at <= NOW() - make_interval(secs => ${cadaSeg})) RETURNING clave`;
  if (turno.rows[0]) await recordarMetas(actor);
}
