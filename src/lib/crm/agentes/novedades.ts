import { sql } from "@/lib/db";
import { type Cupo, contar, enviarPorFlujo, type ResultadoEnvio } from "../envio-flujo";
import { flujoPorTipo, puedeEnviarSolo } from "../flujos";
import { actorDeAgente } from "./identidad";

/**
 * Agente de novedades (ola 4 del 8-dic-2026): cada novedad que Victor aprobó
 * en los últimos `dias` va a la persona de cada proyecto activo o en arranque
 * de ese producto (o de todos, si la novedad no tiene producto). Una vez por
 * persona y novedad; la que choque con el tope semanal sale otro día.
 */
export type ResultadoNovedades = { omitido?: "inactivo"; novedades: number; correos: Partial<Record<ResultadoEnvio, number>> };

export async function enviarNovedades(cupo: Cupo, ahora = new Date()): Promise<ResultadoNovedades> {
  const f = await flujoPorTipo("novedades");
  if (!puedeEnviarSolo(f)) return { omitido: "inactivo", novedades: 0, correos: {} };
  const actor = await actorDeAgente("novedades");
  const corte = new Date(ahora.getTime() - f.dias * 864e5).toISOString();
  const vigentes = await sql<{ id: number; titulo: string; cuerpo: string; producto_id: number | null }>`
    SELECT id, titulo, cuerpo, producto_id FROM crm_novedades WHERE estado = 'aprobada' AND aprobado_at >= ${corte} ORDER BY aprobado_at, id`;
  const resultados: ResultadoEnvio[] = [];
  for (const n of vigentes.rows) {
    const destinos = await sql<{ persona_id: number; producto: string | null }>`
      SELECT DISTINCT ON (pr.persona_id) pr.persona_id, prod.nombre AS producto
      FROM crm_proyectos pr LEFT JOIN crm_productos prod ON prod.id = pr.producto_id
      WHERE pr.estado IN ('activo', 'arranque') AND pr.persona_id IS NOT NULL
        AND (${n.producto_id}::int IS NULL OR pr.producto_id = ${n.producto_id})
        AND NOT EXISTS (SELECT 1 FROM crm_flujo_envios e WHERE e.flujo = 'novedades' AND e.persona_id = pr.persona_id AND e.clave = ${`n${n.id}`})
      ORDER BY pr.persona_id, pr.id`;
    for (const d of destinos.rows) {
      const e = await enviarPorFlujo(actor, f, { personaId: d.persona_id, clave: `n${n.id}`, variables: { producto: d.producto, titulo: n.titulo, novedad: n.cuerpo } }, cupo);
      resultados.push(e.resultado);
    }
  }
  return { novedades: vigentes.rows.length, correos: contar(resultados) };
}
