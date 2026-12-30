import { sql } from "@/lib/db";
import { getAllPosts } from "@/lib/blog";
import { type Cupo, contar, enviarPorFlujo, type ResultadoEnvio } from "../envio-flujo";
import { flujoPorTipo, puedeEnviarSolo } from "../flujos";
import { actorDeAgente } from "./identidad";

/**
 * Agente del blog (ola 4 del 8-dic-2026): un artículo nuevo en español de
 * calidev.dev (publicado en los últimos `dias`) va en un correo corto a quien
 * marcó «quiero recibir novedades» y no pidió la baja comercial. Por persona,
 * el más nuevo que no haya recibido; el tope semanal deja uno por semana.
 *
 * Los artículos se leen de `content/blog/*.mdx` (next.config incluye la
 * carpeta en la función del cron de Vercel).
 */
export type ArticuloBlog = { slug: string; title: string; description: string; date: string };
export type ResultadoBlog = { omitido?: "inactivo"; articulos: number; correos: Partial<Record<ResultadoEnvio, number>> };

const SITIO = () => process.env.NEXT_PUBLIC_SITE_URL || "https://calidev.dev";

export async function avisarBlog(cupo: Cupo, ahora = new Date(), articulos?: ArticuloBlog[]): Promise<ResultadoBlog> {
  const f = await flujoPorTipo("blog");
  if (!puedeEnviarSolo(f)) return { omitido: "inactivo", articulos: 0, correos: {} };
  const corte = ahora.getTime() - f.dias * 864e5;
  const nuevos = (articulos ?? (await getAllPosts("es")))
    .filter((a) => {
      const t = Date.parse(`${a.date.slice(0, 10)}T12:00:00Z`);
      return t >= corte && t <= ahora.getTime() + 864e5;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!nuevos.length) return { articulos: 0, correos: {} };
  const actor = await actorDeAgente("blog");
  const personas = await sql<{ id: number; recibidos: string[] }>`
    SELECT p.id, COALESCE(array_agg(e.clave) FILTER (WHERE e.clave IS NOT NULL), '{}') AS recibidos
    FROM crm_personas p LEFT JOIN crm_flujo_envios e ON e.flujo = 'blog' AND e.persona_id = p.id
    WHERE p.acepta_novedades_at IS NOT NULL AND p.baja_comercial_at IS NULL AND p.fusionada_en IS NULL AND p.correo LIKE '%_@_%'
    GROUP BY p.id ORDER BY p.id LIMIT 1000`;
  const resultados: ResultadoEnvio[] = [];
  for (const p of personas.rows) {
    const a = nuevos.find((x) => !p.recibidos.includes(`b:${x.slug}`));
    if (!a) continue;
    const e = await enviarPorFlujo(
      actor,
      f,
      { personaId: p.id, clave: `b:${a.slug}`, variables: { titulo: a.title, resumen: a.description, enlace: `${SITIO()}/es/blog/${a.slug}` } },
      cupo,
    );
    resultados.push(e.resultado);
  }
  return { articulos: nuevos.length, correos: contar(resultados) };
}
