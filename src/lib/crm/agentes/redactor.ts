import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "../actor";
import { auditar } from "../auditoria";
import { escribirArticulo } from "../blog/articulo";
import type { ArticuloCrm } from "../blog/articulos";
import { buscarPalabras, slugDe } from "../blog/palabras";
import { CLAVES_BLOG, PRODUCTOS_BLOG, type ClaveBlog } from "../blog/productos";
import { elegirTemas } from "../blog/temas";
import { actorDeAgente } from "./identidad";

/**
 * El agente redactor, dos veces por semana o con «Escribir ahora»: averigua qué
 * busca en Google el cliente de cada producto, elige temas y deja un artículo
 * escrito. No publica nada: eso lo aprueba una persona.
 *
 * Con LLENO borradores esperando no escribe más. Los productos se turnan: va el
 * que lleva más tiempo sin artículo.
 */
export const LLENO = 2;
const INTENTOS = 3;
const DIAS_INVESTIGAR = 30;

export type Redaccion = { investigado: string | null; temas: number; articulo: { id: number; titulo: string } | null; costo_usd: number; pausa: string | null };

/** Busca palabras y guarda los temas elegidos. Devuelve false si a ese producto ya se le buscó hace poco. */
async function investigar(agente: Actor, clave: ClaveBlog, c: Redaccion, ahora: Date): Promise<boolean> {
  const hace = await sql`
    SELECT 1 FROM crm_auditoria WHERE accion = 'investigar' AND entidad = 'articulo' AND despues->>'producto' = ${clave}
      AND at > ${new Date(ahora.getTime() - DIAS_INVESTIGAR * 864e5).toISOString()} LIMIT 1`;
  if (hace.rowCount) return false;
  const p = PRODUCTOS_BLOG[clave];
  // shortcut: si el modelo falla justo después, esta búsqueda no queda anotada y se paga otra vez (0,09 USD); guardar las palabras si pasa seguido.
  const { palabras, costo } = await buscarPalabras(p.semillas, p.lugar);
  c.investigado = p.nombre;
  c.costo_usd += costo;
  const usadas = (await sql<{ palabra: string }>`SELECT palabra FROM crm_articulos WHERE producto = ${clave}`).rows.map((x) => x.palabra);
  const temas = await elegirTemas(p, palabras, usadas);
  for (const t of temas) {
    c.temas += (await sql`
      INSERT INTO crm_articulos (tema, palabra, volumen, producto, slug) VALUES (${t.tema}, ${t.palabra}, ${t.volumen}, ${clave}, ${slugDe(t.palabra)})
      ON CONFLICT DO NOTHING`).rowCount;
  }
  await auditar(agente, "investigar", "articulo", null, null, { producto: clave, temas: c.temas, costo_usd: costo });
  return true;
}

/** Toma el tema más buscado del producto. `intentos` sube al tomarlo: un tema que siempre falla no tapa a los demás. */
const tomarTema = async (clave: ClaveBlog) =>
  (await sql<ArticuloCrm>`
    UPDATE crm_articulos SET intentos = intentos + 1 WHERE id = (
      SELECT id FROM crm_articulos WHERE producto = ${clave} AND estado = 'tema' AND intentos < ${INTENTOS}
      ORDER BY intentos, volumen DESC, id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`).rows[0];

export async function redactarBlog(ahora = new Date()): Promise<Redaccion> {
  const agente = await actorDeAgente("redactor");
  const c: Redaccion = { investigado: null, temas: 0, articulo: null, costo_usd: 0, pausa: null };
  const esperando = (await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM crm_articulos WHERE estado = 'borrador'`).rows[0].n;
  if (esperando >= LLENO) return { ...c, pausa: `Hay ${esperando} artículos esperando revisión.` };

  const ultimos = new Map((await sql<{ producto: string; ultimo: Date | string | null }>`
    SELECT producto, MAX(escrito_at) AS ultimo FROM crm_articulos GROUP BY producto`).rows.map((x) => [x.producto, x.ultimo ? new Date(x.ultimo).getTime() : 0]));
  const turno = [...CLAVES_BLOG].sort((a, b) => (ultimos.get(a) ?? 0) - (ultimos.get(b) ?? 0));

  for (const clave of turno) {
    let t: ArticuloCrm | undefined = await tomarTema(clave);
    if (!t && !c.investigado) {
      try {
        if (await investigar(agente, clave, c, ahora)) t = await tomarTema(clave);
      } catch (e) {
        // Sin buscador todavía se puede escribir de los temas que ya hay de otro producto.
        console.error(`redactor: no se pudo investigar ${clave}`, e);
        c.pausa = e instanceof Error ? e.message : "No se pudo investigar.";
      }
    }
    if (!t) continue;
    try {
      const a = await escribirArticulo(PRODUCTOS_BLOG[clave], t.palabra, t.tema);
      const r = await sql`
        UPDATE crm_articulos SET estado = 'borrador', titulo = ${a.titulo}, descripcion = ${a.descripcion}, cuerpo = ${a.cuerpo},
          etiquetas = ${JSON.stringify(a.etiquetas)}, escrito_at = NOW() WHERE id = ${t.id} AND estado = 'tema' RETURNING id`;
      if (!r.rowCount) return { ...c, pausa: "Otra corrida ya escribió ese tema." };
      await auditar(agente, "escribir", "articulo", t.id, { estado: "tema" }, { estado: "borrador", titulo: a.titulo });
      return { ...c, articulo: { id: t.id, titulo: a.titulo }, pausa: null };
    } catch (e) {
      console.error(`redactor: no salió «${t.palabra}»`, e);
      // Si el modelo no está, la culpa no es del tema: no se le gasta el intento.
      if (e instanceof ErrorCrm && e.codigo === "modelo_no_disponible") await sql`UPDATE crm_articulos SET intentos = intentos - 1 WHERE id = ${t.id}`;
      return { ...c, pausa: e instanceof Error ? e.message : "No se pudo escribir." };
    }
  }
  return { ...c, pausa: c.pausa ?? "No quedan temas por escribir. El agente vuelve a investigar cuando pasen 30 días." };
}
