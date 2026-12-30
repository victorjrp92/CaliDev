import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "../actor";
import { auditar } from "../auditoria";
import { exigir } from "../guardia";

/**
 * Los artículos que escribe el agente del blog. Nacen como tema, pasan a
 * borrador y solo una persona con permiso de aprobar los publica en
 * calidev.dev/es/blog. Los que ya vivían en `content/blog` siguen ahí.
 */
export type ArticuloCrm = {
  id: number;
  tema: string;
  palabra: string;
  volumen: number;
  producto: string;
  estado: "tema" | "borrador" | "publicado" | "descartado";
  slug: string;
  titulo: string | null;
  descripcion: string | null;
  cuerpo: string | null;
  etiquetas: string[];
  intentos: number;
  escrito_at: string | null;
  publicado_por: number | null;
  publicado_at: string | null;
};

export const VISTAS = { borrador: "Por revisar", publicado: "Publicados", tema: "Temas", descartado: "Descartados" } as const;
export type Vista = keyof typeof VISTAS;
export const esVista = (v: unknown): v is Vista => typeof v === "string" && Object.hasOwn(VISTAS, v);

export async function listarArticulos(actor: Actor, vista: Vista): Promise<ArticuloCrm[]> {
  exigir(actor, "ventas:leer");
  return (await sql<ArticuloCrm>`
    SELECT * FROM crm_articulos WHERE estado = ${vista}
    ORDER BY COALESCE(publicado_at, escrito_at) DESC NULLS LAST, volumen DESC, id LIMIT 200`).rows;
}

export async function contarArticulos(actor: Actor): Promise<Record<string, number>> {
  exigir(actor, "ventas:leer");
  const r = await sql<{ estado: string; n: number }>`SELECT estado, COUNT(*)::int AS n FROM crm_articulos GROUP BY estado`;
  return Object.fromEntries(r.rows.map((x) => [x.estado, x.n]));
}

export async function articuloPorId(actor: Actor, id: number): Promise<ArticuloCrm> {
  exigir(actor, "ventas:leer");
  const a = (await sql<ArticuloCrm>`SELECT * FROM crm_articulos WHERE id = ${id}`).rows[0];
  if (!a) throw new ErrorCrm(404, "no_existe", `No hay artículo ${id}.`);
  return a;
}

const yaCambio = () => new ErrorCrm(409, "ya_cambio", "Ese artículo ya cambió de estado. Recarga la página.");

export async function editarArticulo(actor: Actor, id: number, d: { titulo: string; descripcion: string; cuerpo: string }): Promise<ArticuloCrm> {
  exigir(actor, "ventas:escribir");
  const antes = await articuloPorId(actor, id);
  const r = await sql`
    UPDATE crm_articulos SET titulo = ${d.titulo}, descripcion = ${d.descripcion}, cuerpo = ${d.cuerpo} WHERE id = ${id} AND estado = 'borrador' RETURNING id`;
  if (!r.rowCount) throw yaCambio();
  await auditar(actor, "editar", "articulo", id, { titulo: antes.titulo, descripcion: antes.descripcion, cuerpo: antes.cuerpo }, d);
  return articuloPorId(actor, id);
}

/** Lo pone en la web. Conserva la primera fecha: retirarlo para corregir una línea no lo vuelve nuevo. */
export async function publicarArticulo(actor: Actor, id: number): Promise<ArticuloCrm> {
  exigir(actor, "flujos:aprobar");
  await articuloPorId(actor, id);
  const r = await sql`
    UPDATE crm_articulos SET estado = 'publicado', publicado_por = ${actor.usuario.id}, publicado_at = COALESCE(publicado_at, NOW())
    WHERE id = ${id} AND estado = 'borrador' AND titulo IS NOT NULL AND descripcion IS NOT NULL AND cuerpo IS NOT NULL RETURNING id`;
  if (!r.rowCount) throw yaCambio();
  await auditar(actor, "publicar", "articulo", id, { estado: "borrador" }, { estado: "publicado" });
  return articuloPorId(actor, id);
}

/** Lo quita de la web y lo deja otra vez en borrador. */
export async function retirarArticulo(actor: Actor, id: number): Promise<ArticuloCrm> {
  exigir(actor, "flujos:aprobar");
  await articuloPorId(actor, id);
  const r = await sql`UPDATE crm_articulos SET estado = 'borrador' WHERE id = ${id} AND estado = 'publicado' RETURNING id`;
  if (!r.rowCount) throw yaCambio();
  await auditar(actor, "retirar", "articulo", id, { estado: "publicado" }, { estado: "borrador" });
  return articuloPorId(actor, id);
}

/** Descarta un tema o un borrador. La fila se queda para que el agente no lo vuelva a proponer. */
export async function descartarArticulo(actor: Actor, id: number): Promise<ArticuloCrm> {
  exigir(actor, "ventas:escribir");
  const antes = await articuloPorId(actor, id);
  const r = await sql`UPDATE crm_articulos SET estado = 'descartado' WHERE id = ${id} AND estado IN ('tema', 'borrador') RETURNING id`;
  if (!r.rowCount) throw yaCambio();
  await auditar(actor, "descartar", "articulo", id, { estado: antes.estado }, { estado: "descartado" });
  return articuloPorId(actor, id);
}
