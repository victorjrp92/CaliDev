import { sql } from "@/lib/db";

/**
 * Lo que las llamadas enseñan sobre cada tipo de empresa de Google. Se aplica al
 * calificar las siguientes: así una categoría que los vendedores descartan casi
 * siempre deja de ocupar sus cinco leads del día.
 */
export type Leccion = { producto: string; categoria: string; respuestas: number; interesados: number; fuera: number; ajuste: number };

export const ajusteDe = (l: { respuestas: number; interesados: number; fuera: number }) =>
  l.respuestas >= 3 && l.fuera / l.respuestas >= 0.6 ? -25 : l.interesados >= 2 && l.interesados / l.respuestas >= 0.3 ? 10 : 0;

/** Solo las que cambian algo. */
export async function lecciones(): Promise<Leccion[]> {
  const r = await sql<Omit<Leccion, "ajuste">>`
    SELECT p.producto, p.categoria, COUNT(*)::int AS respuestas,
      (COUNT(*) FILTER (WHERE l.resultado = 'interesado'))::int AS interesados,
      (COUNT(*) FILTER (WHERE l.motivo IN ('no_es_tipo', 'muy_pequeno')))::int AS fuera
    FROM crm_prospecto_llamadas l JOIN crm_prospectos p ON p.id = l.prospecto_id
    WHERE l.resultado <> 'no_contesta' AND p.categoria IS NOT NULL GROUP BY 1, 2 ORDER BY 1, 2`;
  return r.rows.map((l) => ({ ...l, ajuste: ajusteDe(l) })).filter((l) => l.ajuste !== 0);
}
