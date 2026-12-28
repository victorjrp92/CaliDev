import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { auditar } from "./auditoria";
import { DIAS_POSPONER, DIAS_QUIETA, etapaFinal, etapaInicial, PROCESOS, procesoDe } from "./procesos";

/**
 * Tareas: lo que alguien (humano o agente) tiene que hacer, con área y
 * vencimiento. «Pedir X antes de la llamada» del agente de preparación es una
 * de estas (spec §9).
 *
 * Si el área es un proceso con tablero (procesos.ts), la tarea lleva además su
 * etapa. Etapa final y estado «hecha» van siempre juntos, se cierre desde el
 * tablero, desde Hoy o por el CLI.
 */
export const AREAS = ["ventas", "agenda", "contactos", "contratos", "finanzas", "clientes", "contenido", "marketing", "desarrollo", "administracion", "general"] as const;

export type Tarea = {
  id: number;
  titulo: string;
  detalle: string | null;
  area: string;
  /** Solo en áreas con tablero (procesos.ts). */
  etapa: string | null;
  /** Último cambio de etapa; null si no se ha movido desde que se creó. */
  etapa_at: string | null;
  entidad: string | null;
  entidad_id: string | null;
  asignada_a: number | null;
  asignada: string | null;
  vence_at: string | null;
  estado: "abierta" | "hecha" | "cancelada";
  /** La meta del mes que empuja (metas.ts), con su nombre y su mes. */
  meta_id: number | null;
  meta: string | null;
  meta_mes: string | null;
  /** La creó el CRM para avisar cómo va una meta. */
  recordatorio: boolean;
  creada_por: number | null;
  cerrada_at: string | null;
  created_at: string;
};

export async function tareaPorId(id: number): Promise<Tarea | null> {
  const r = await sql<Tarea>`SELECT t.*, u.nombre AS asignada, m.nombre AS meta, m.mes AS meta_mes FROM crm_tareas t LEFT JOIN crm_usuarios u ON u.id = t.asignada_a LEFT JOIN crm_metas m ON m.id = t.meta_id WHERE t.id = ${id}`;
  return r.rows[0] ?? null;
}

export async function listarTareas(f: { asignadaA?: number | null; area?: string | null; estado?: string | null; venceAntes?: string | null; limite?: number } = {}): Promise<Tarea[]> {
  const lim = Math.min(Math.max(f.limite ?? 200, 1), 500);
  const r = await sql<Tarea>`
    SELECT t.*, u.nombre AS asignada, m.nombre AS meta, m.mes AS meta_mes FROM crm_tareas t LEFT JOIN crm_usuarios u ON u.id = t.asignada_a LEFT JOIN crm_metas m ON m.id = t.meta_id
    WHERE t.estado = ${f.estado ?? "abierta"}
      AND (${f.asignadaA ?? null}::int IS NULL OR t.asignada_a = ${f.asignadaA ?? null})
      AND (${f.area ?? null}::text IS NULL OR t.area = ${f.area ?? null})
      AND (${f.venceAntes ?? null}::timestamptz IS NULL OR t.vence_at < ${f.venceAntes ?? null})
    ORDER BY t.vence_at ASC NULLS LAST, t.id LIMIT ${lim}`;
  return r.rows;
}

/** Lo que pintan los tableros: lo abierto y lo terminado hace poco. */
export async function tareasDeTableros(f: { area?: string | null; asignadaA?: number | null; diasTerminado: number }): Promise<Tarea[]> {
  const areas = f.area ? [f.area] : PROCESOS.map((p) => p.clave);
  const r = await sql<Tarea>`
    SELECT t.*, u.nombre AS asignada, m.nombre AS meta, m.mes AS meta_mes FROM crm_tareas t LEFT JOIN crm_usuarios u ON u.id = t.asignada_a LEFT JOIN crm_metas m ON m.id = t.meta_id
    WHERE t.area = ANY(${areas})
      AND (t.estado = 'abierta' OR (t.estado = 'hecha' AND t.cerrada_at > NOW() - make_interval(days => ${f.diasTerminado}::int)))
      AND (${f.asignadaA ?? null}::int IS NULL OR t.asignada_a = ${f.asignadaA ?? null})
    ORDER BY t.id`;
  return r.rows;
}

/**
 * Las que nadie mueve: abiertas en un tablero, con 7 días o más en su etapa.
 * No avisa de lo que espera su turno (sin empezar y con fecha futura) ni de lo
 * que se pospuso. Lo más quieto primero.
 */
export async function tareasQuietas(ahora = new Date()): Promise<Tarea[]> {
  const iniciales = PROCESOS.map((p) => `${p.clave}:${etapaInicial(p)}`);
  const r = await sql<Tarea>`
    SELECT t.*, u.nombre AS asignada, m.nombre AS meta, m.mes AS meta_mes FROM crm_tareas t LEFT JOIN crm_usuarios u ON u.id = t.asignada_a LEFT JOIN crm_metas m ON m.id = t.meta_id
    WHERE t.estado = 'abierta' AND t.area = ANY(${PROCESOS.map((p) => p.clave)})
      AND COALESCE(t.etapa_at, t.created_at) <= ${new Date(ahora.getTime() - DIAS_QUIETA * 864e5).toISOString()}::timestamptz
      AND (t.avisar_desde IS NULL OR t.avisar_desde <= ${ahora.toISOString()}::timestamptz)
      AND NOT (t.vence_at IS NOT NULL AND t.vence_at > ${ahora.toISOString()}::timestamptz AND (t.etapa IS NULL OR t.area || ':' || t.etapa = ANY(${iniciales})))
    ORDER BY COALESCE(t.etapa_at, t.created_at), t.id LIMIT 100`;
  return r.rows;
}

/** Es normal que espere: el aviso vuelve en unos días. La tarea no cambia. */
export async function posponerAviso(actor: Actor, id: number, ahora = new Date()): Promise<Tarea> {
  const antes = await tareaPorId(id);
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay tarea ${id}.`);
  if (antes.estado !== "abierta") throw new ErrorCrm(400, "regla_tarea", `La tarea ya está ${antes.estado}.`);
  await sql`UPDATE crm_tareas SET avisar_desde = ${new Date(ahora.getTime() + DIAS_POSPONER * 864e5).toISOString()} WHERE id = ${id}`;
  const despues = (await tareaPorId(id))!;
  await auditar(actor, "posponer_aviso", "tarea", id, antes, despues);
  return despues;
}

/** Fecha de vencimiento: un día suelto vence a las 6 pm de Colombia. */
function vencimiento(v: string | null | undefined): string | null {
  if (!v) return null;
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T18:00:00-05:00` : v);
  if (Number.isNaN(t)) throw new ErrorCrm(400, "campo_invalido", "Fecha de vencimiento: AAAA-MM-DD o ISO.", "vence_at");
  return new Date(t).toISOString();
}

export async function asignable(id: number | null | undefined): Promise<number | null> {
  if (id === null || id === undefined) return null;
  const r = await sql`SELECT 1 FROM crm_usuarios WHERE id = ${id} AND activo`;
  if (!r.rows[0]) throw new ErrorCrm(400, "campo_invalido", `No hay un usuario activo con id ${id}.`, "asignada_a");
  return id;
}

async function metaValida(id: number | null | undefined): Promise<number | null> {
  if (id === null || id === undefined) return null;
  const r = await sql`SELECT 1 FROM crm_metas WHERE id = ${id} AND archivada_at IS NULL`;
  if (!r.rows[0]) throw new ErrorCrm(400, "campo_invalido", `No hay una meta activa con id ${id}.`, "meta_id");
  return id;
}

export async function crearTarea(actor: Actor | null, d: { titulo: string; detalle?: string | null; etapa?: string | null; area?: string; entidad?: string | null; entidadId?: string | number | null; asignadaA?: number | null; venceAt?: string | null; metaId?: number | null }): Promise<Tarea> {
  const titulo = typeof d.titulo === "string" ? d.titulo.trim() : "";
  if (!titulo) throw new ErrorCrm(400, "campo_requerido", "La tarea necesita un título.", "titulo");
  const area = d.area ?? "general";
  if (!(AREAS as readonly string[]).includes(area)) throw new ErrorCrm(400, "campo_invalido", `Área: ${AREAS.join(", ")}.`, "area");
  const vence = vencimiento(d.venceAt);
  const asignada = await asignable(d.asignadaA);
  const meta = await metaValida(d.metaId);
  const p = procesoDe(area);
  if (d.etapa && !p) throw new ErrorCrm(400, "campo_invalido", `El área ${area} no tiene etapas.`, "etapa");
  const etapa = p ? (d.etapa || etapaInicial(p)) : null;
  // Una tarea nace abierta: a la etapa final se llega moviéndola.
  const validas = p ? p.etapas.slice(0, -1).map((e) => e.clave) : [];
  if (etapa && !validas.includes(etapa)) throw new ErrorCrm(400, "campo_invalido", `Etapa para empezar en ${p!.nombre}: ${validas.join(", ")}.`, "etapa");
  const r = await sql<{ id: number }>`
    INSERT INTO crm_tareas (titulo, detalle, area, etapa, entidad, entidad_id, asignada_a, vence_at, meta_id, creada_por)
    VALUES (${titulo}, ${d.detalle?.trim() || null}, ${area}, ${etapa}, ${d.entidad ?? null},
            ${d.entidadId == null ? null : String(d.entidadId)}, ${asignada}, ${vence}, ${meta}, ${actor?.usuario.id ?? null}) RETURNING id`;
  const t = (await tareaPorId(r.rows[0].id))!;
  await auditar(actor, "crear", "tarea", t.id, null, t);
  return t;
}

/** Tomar = asignármela. Cerrar = hecha o cancelada. */
export async function tomarTarea(actor: Actor, id: number): Promise<Tarea> {
  const antes = await tareaPorId(id);
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay tarea ${id}.`);
  if (antes.estado !== "abierta") throw new ErrorCrm(400, "regla_tarea", `La tarea ya está ${antes.estado}.`);
  await sql`UPDATE crm_tareas SET asignada_a = ${actor.usuario.id} WHERE id = ${id}`;
  const despues = (await tareaPorId(id))!;
  await auditar(actor, "tomar", "tarea", id, antes, despues);
  return despues;
}

export async function cerrarTarea(actor: Actor, id: number, estado: "hecha" | "cancelada" = "hecha"): Promise<Tarea> {
  if (estado !== "hecha" && estado !== "cancelada") throw new ErrorCrm(400, "campo_invalido", "Estado: hecha o cancelada.", "estado");
  const antes = await tareaPorId(id);
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay tarea ${id}.`);
  const p = procesoDe(antes.area);
  const final = p && estado === "hecha" ? etapaFinal(p) : null;
  const r = await sql`
    UPDATE crm_tareas SET estado = ${estado}, cerrada_at = NOW(), etapa = COALESCE(${final}::text, etapa),
      etapa_at = CASE WHEN ${final}::text IS NULL THEN etapa_at ELSE NOW() END
    WHERE id = ${id} AND estado = 'abierta' RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(400, "regla_tarea", `La tarea ya está ${antes.estado}.`);
  const despues = (await tareaPorId(id))!;
  await auditar(actor, "cerrar", "tarea", id, antes, despues);
  return despues;
}

/** Mueve una tarea por las etapas de su proceso. La final la cierra como hecha; salir de la final la reabre. */
export async function moverTarea(actor: Actor, id: number, a: string): Promise<Tarea> {
  const antes = await tareaPorId(id);
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay tarea ${id}.`);
  const p = procesoDe(antes.area);
  if (!p) throw new ErrorCrm(400, "regla_tarea", `El área ${antes.area} no tiene tablero: esta tarea se cierra, no se mueve.`);
  if (!p.etapas.some((e) => e.clave === a)) throw new ErrorCrm(400, "campo_invalido", `Etapa de ${p.nombre}: ${p.etapas.map((e) => e.clave).join(", ")}.`, "etapa");
  if (antes.estado === "cancelada") throw new ErrorCrm(400, "regla_tarea", "La tarea está cancelada.");
  if ((antes.etapa ?? etapaInicial(p)) === a) return antes;
  const hecha = a === etapaFinal(p);
  const r = await sql`
    UPDATE crm_tareas SET etapa = ${a}, etapa_at = NOW(), estado = ${hecha ? "hecha" : "abierta"}, cerrada_at = ${hecha ? new Date().toISOString() : null}
    WHERE id = ${id} AND estado <> 'cancelada' RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(400, "regla_tarea", "La tarea está cancelada.");
  const despues = (await tareaPorId(id))!;
  await auditar(actor, "mover", "tarea", id, antes, despues);
  return despues;
}

/** Cambia solo lo que venga; null borra el detalle, el responsable, la fecha o la meta. */
export async function editarTarea(actor: Actor, id: number, d: { titulo?: string; detalle?: string | null; asignadaA?: number | null; venceAt?: string | null; metaId?: number | null }): Promise<Tarea> {
  const antes = await tareaPorId(id);
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay tarea ${id}.`);
  const titulo = d.titulo === undefined ? antes.titulo : d.titulo.trim();
  if (!titulo) throw new ErrorCrm(400, "campo_requerido", "La tarea necesita un título.", "titulo");
  const detalle = d.detalle === undefined ? antes.detalle : d.detalle?.trim() || null;
  // Quien ya la tenía puede estar inactivo: solo se valida si cambia.
  const asignada = d.asignadaA === undefined || d.asignadaA === antes.asignada_a ? antes.asignada_a : await asignable(d.asignadaA);
  const vence = d.venceAt === undefined ? antes.vence_at : vencimiento(d.venceAt);
  const meta = d.metaId === undefined || d.metaId === antes.meta_id ? antes.meta_id : await metaValida(d.metaId);
  await sql`UPDATE crm_tareas SET titulo = ${titulo}, detalle = ${detalle}, asignada_a = ${asignada}, vence_at = ${vence}, meta_id = ${meta} WHERE id = ${id}`;
  const despues = (await tareaPorId(id))!;
  await auditar(actor, "editar", "tarea", id, antes, despues);
  return despues;
}
