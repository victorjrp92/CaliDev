import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { auditar } from "./auditoria";
import { exigir } from "./guardia";

/**
 * Novedades de producto (ola 4 del 8-dic-2026): el equipo escribe 2–3 líneas,
 * Victor aprueba cada una y el agente de novedades la manda a los clientes
 * de ese producto (o de todos), respetando el tope semanal.
 *
 * Aquí vive también el «quiero recibir novedades» de una persona: el blog
 * solo sale a quien lo marcó.
 */
export type Novedad = {
  id: number;
  producto_id: number | null;
  producto: string | null;
  titulo: string;
  cuerpo: string;
  estado: "borrador" | "aprobada" | "descartada";
  creado_por: number | null;
  autor: string | null;
  aprobado_por: number | null;
  aprobado_at: string | null;
  created_at: string;
  enviados: number;
};

async function novedades(id: number | null, limite = 100): Promise<Novedad[]> {
  const r = await sql<Novedad>`
    SELECT n.id, n.producto_id, pr.nombre AS producto, n.titulo, n.cuerpo, n.estado, n.creado_por, u.nombre AS autor,
      n.aprobado_por, n.aprobado_at, n.created_at,
      (SELECT COUNT(*) FROM crm_flujo_envios e WHERE e.flujo = 'novedades' AND e.clave = 'n' || n.id AND e.mensaje_id IS NOT NULL)::int AS enviados
    FROM crm_novedades n LEFT JOIN crm_productos pr ON pr.id = n.producto_id LEFT JOIN crm_usuarios u ON u.id = n.creado_por
    WHERE (${id}::int IS NULL OR n.id = ${id})
    ORDER BY n.created_at DESC, n.id DESC LIMIT ${limite}`;
  return r.rows;
}

export async function listarNovedades(actor: Actor): Promise<Novedad[]> {
  exigir(actor, "contactos:leer");
  return novedades(null);
}

async function novedadPorId(id: number): Promise<Novedad> {
  const n = (await novedades(id))[0];
  if (!n) throw new ErrorCrm(404, "no_existe", `No hay novedad ${id}.`);
  return n;
}

export async function crearNovedad(actor: Actor, d: { titulo?: unknown; cuerpo?: unknown; productoId?: unknown }): Promise<Novedad> {
  exigir(actor, "novedades:escribir");
  const titulo = typeof d.titulo === "string" ? d.titulo.trim() : "";
  const cuerpo = typeof d.cuerpo === "string" ? d.cuerpo.trim() : "";
  if (!titulo) throw new ErrorCrm(400, "campo_requerido", "Falta el título.", "titulo");
  if (titulo.length > 120) throw new ErrorCrm(400, "campo_invalido", "título: máximo 120 caracteres.", "titulo");
  if (!cuerpo) throw new ErrorCrm(400, "campo_requerido", "Escribe la novedad (2 o 3 líneas).", "cuerpo");
  if (cuerpo.length > 1500) throw new ErrorCrm(400, "campo_invalido", "La novedad va en 2 o 3 líneas: máximo 1.500 caracteres.", "cuerpo");
  let productoId: number | null = null;
  if (d.productoId != null && d.productoId !== "") {
    productoId = Number(d.productoId);
    if (!Number.isInteger(productoId) || !(await sql`SELECT 1 FROM crm_productos WHERE id = ${productoId}`).rows[0]) {
      throw new ErrorCrm(400, "campo_invalido", "Ese producto no existe.", "producto_id");
    }
  }
  const r = await sql<{ id: number }>`
    INSERT INTO crm_novedades (producto_id, titulo, cuerpo, creado_por) VALUES (${productoId}, ${titulo}, ${cuerpo}, ${actor.usuario.id}) RETURNING id`;
  const n = await novedadPorId(r.rows[0].id);
  await auditar(actor, "crear", "novedad", n.id, null, n);
  return n;
}

/** Solo el dueño: aprobar = que el agente la mande a los clientes. */
export async function aprobarNovedad(actor: Actor, id: number): Promise<Novedad> {
  exigir(actor, "flujos:aprobar");
  const r = await sql`
    UPDATE crm_novedades SET estado = 'aprobada', aprobado_por = ${actor.usuario.id}, aprobado_at = NOW()
    WHERE id = ${id} AND estado = 'borrador' RETURNING id`;
  if (!r.rows[0]) {
    const n = await novedadPorId(id);
    throw new ErrorCrm(409, "ya_decidida", `Esa novedad ya está ${n.estado}.`);
  }
  const n = await novedadPorId(id);
  await auditar(actor, "aprobar", "novedad", id, null, { titulo: n.titulo, cuerpo: n.cuerpo, producto_id: n.producto_id });
  return n;
}

/** Descartar también frena una aprobada: lo que no haya salido ya no sale. */
export async function descartarNovedad(actor: Actor, id: number): Promise<Novedad> {
  exigir(actor, "novedades:escribir");
  const r = await sql`UPDATE crm_novedades SET estado = 'descartada' WHERE id = ${id} AND estado <> 'descartada' RETURNING id`;
  if (!r.rows[0]) {
    await novedadPorId(id);
    throw new ErrorCrm(409, "ya_decidida", "Esa novedad ya está descartada.");
  }
  const n = await novedadPorId(id);
  await auditar(actor, "descartar", "novedad", id, null, null);
  return n;
}

/** «Quiero recibir novedades»: marcarlo guarda la fecha de la primera vez; quitarlo la borra. */
export async function marcarNovedades(actor: Actor, personaId: number, acepta: unknown, origen: string): Promise<void> {
  exigir(actor, "contactos:escribir");
  if (typeof acepta !== "boolean") throw new ErrorCrm(400, "campo_invalido", "acepta: true o false.", "acepta");
  const r = await sql`
    UPDATE crm_personas SET acepta_novedades_at = CASE WHEN ${acepta} THEN COALESCE(acepta_novedades_at, NOW()) ELSE NULL END, updated_at = NOW()
    WHERE id = ${personaId} AND fusionada_en IS NULL RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(404, "no_existe", `No hay persona ${personaId}.`);
  await auditar(actor, acepta ? "acepta_novedades" : "quita_novedades", "persona", personaId, null, { origen: origen.slice(0, 200) });
}
