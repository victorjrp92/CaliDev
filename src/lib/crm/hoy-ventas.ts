import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { semanaColombia } from "./agenda";
import { type Borrador, listarBorradores } from "./borradores";
import { ETAPAS_ABIERTAS } from "./etapas";
import { listarOportunidades, type Oportunidad } from "./oportunidades";

/**
 * El bloque de Ventas de Hoy (spec-vendedor §6, ola 3 del 8-dic-2026): lo que
 * un vendedor mira al empezar el día.
 *
 * - `mias`: solo lo que es de quien mira o no es de nadie (oportunidades con
 *   él de responsable o sin responsable). «Todo el equipo» = todo.
 * - En «su semana» cuenta lo que hizo él: los correos que escribió y las
 *   oportunidades que lleva (no las sin responsable).
 */
export type Respondio = {
  persona_id: number;
  persona: string;
  empresa: string | null;
  oportunidad_id: number | null;
  canal: string;
  asunto: string | null;
  cuerpo: string;
  at: string;
};

export type SinOportunidad = { persona_id: number; persona: string; empresa: string | null; created_at: string };

export type SemanaVendedor = { desde: string; hasta: string; contactados: number; respondieron: number; reuniones: number; propuestas: number; ganados: number };

export type VentasHoy = {
  /** El último mensaje de la persona es suyo y nadie le ha contestado: primero el que más lleva esperando. */
  respondieron: Respondio[];
  /** Próximo paso que vence hoy, más tarde (lo ya vencido va en «Próximo paso vencido»). */
  vencen_hoy: Oportunidad[];
  /** Personas que no tienen ninguna oportunidad: nadie las está trabajando. */
  sin_oportunidad: { total: number; primeras: SinOportunidad[] };
  semana: SemanaVendedor;
  /** Borradores del agente de seguimiento para leads que se enfriaron: se envían con un clic (ola 4). */
  borradores: Borrador[];
};

const n = async (q: Promise<{ rows: { n: string | number }[] }>) => Number((await q).rows[0]?.n ?? 0);

export async function respondieron(f: { yo: number; mias: boolean; limite?: number }): Promise<Respondio[]> {
  const r = await sql<Respondio>`
    WITH ultimo AS (
      SELECT DISTINCT ON (m.persona_id) m.persona_id, m.sentido, m.canal, m.asunto, m.cuerpo, m.created_at
      FROM crm_mensajes m WHERE m.estado <> 'fallo'
      ORDER BY m.persona_id, m.created_at DESC, m.id DESC
    )
    SELECT u.persona_id, p.nombre AS persona, e.nombre AS empresa, op.id AS oportunidad_id, u.canal, u.asunto, u.cuerpo, u.created_at AS at
    FROM ultimo u JOIN crm_personas p ON p.id = u.persona_id LEFT JOIN crm_empresas e ON e.id = p.empresa_id
    LEFT JOIN LATERAL (
      SELECT o.id, o.responsable_id FROM crm_oportunidades o WHERE o.persona_id = u.persona_id
      ORDER BY (o.etapa = ANY(${ETAPAS_ABIERTAS}::text[])) DESC, o.updated_at DESC, o.id DESC LIMIT 1
    ) op ON TRUE
    WHERE u.sentido = 'entrante'
      AND (NOT ${f.mias} OR op.responsable_id IS NULL OR op.responsable_id = ${f.yo})
    ORDER BY u.created_at ASC LIMIT ${f.limite ?? 50}`;
  return r.rows;
}

export async function sinOportunidad(limite = 10): Promise<VentasHoy["sin_oportunidad"]> {
  // Con baja comercial no se le vende: no cuenta como pendiente.
  const total = await n(sql`
    SELECT COUNT(*) AS n FROM crm_personas p
    WHERE NOT EXISTS (SELECT 1 FROM crm_oportunidades o WHERE o.persona_id = p.id) AND p.baja_comercial_at IS NULL`);
  const r = await sql<SinOportunidad>`
    SELECT p.id AS persona_id, p.nombre AS persona, e.nombre AS empresa, p.created_at
    FROM crm_personas p LEFT JOIN crm_empresas e ON e.id = p.empresa_id
    WHERE NOT EXISTS (SELECT 1 FROM crm_oportunidades o WHERE o.persona_id = p.id) AND p.baja_comercial_at IS NULL
    ORDER BY p.created_at DESC, p.id DESC LIMIT ${limite}`;
  return { total, primeras: r.rows };
}

/** Oportunidades (de las suyas si `mias`) que llegaron a alguna de esas etapas en la semana. */
const llegaron = (etapas: string[], d: string, h: string, yo: number | null) =>
  n(sql`SELECT COUNT(DISTINCT x.oportunidad_id) AS n FROM crm_etapas_historial x JOIN crm_oportunidades o ON o.id = x.oportunidad_id
        WHERE x.a = ANY(${etapas}::text[]) AND x.at >= ${d} AND x.at < ${h}
          AND (${yo}::int IS NULL OR o.responsable_id = ${yo})`);

export async function semanaVendedor(f: { yo: number; mias: boolean; ahora?: Date }): Promise<SemanaVendedor> {
  const { desde, hasta } = semanaColombia(f.ahora ?? new Date());
  const d = desde.toISOString();
  const h = hasta.toISOString();
  const yo = f.mias ? f.yo : null;
  const [contactados, respondieron, reuniones, propuestas, ganados] = await Promise.all([
    n(sql`SELECT COUNT(DISTINCT persona_id) AS n FROM crm_mensajes
          WHERE sentido = 'saliente' AND estado <> 'fallo' AND created_at >= ${d} AND created_at < ${h}
            AND (${yo}::int IS NULL OR autor_id = ${yo})`),
    // Respondieron: entrantes de la semana de personas a las que él escribió alguna vez o cuya oportunidad lleva.
    n(sql`SELECT COUNT(DISTINCT m.persona_id) AS n FROM crm_mensajes m
          WHERE m.sentido = 'entrante' AND m.created_at >= ${d} AND m.created_at < ${h}
            AND (${yo}::int IS NULL
              OR EXISTS (SELECT 1 FROM crm_mensajes s WHERE s.persona_id = m.persona_id AND s.autor_id = ${yo})
              OR EXISTS (SELECT 1 FROM crm_oportunidades o WHERE o.persona_id = m.persona_id AND o.responsable_id = ${yo}))`),
    llegaron(["llamada1_hecha", "llamada2_hecha", "diagnostico_hecho"], d, h, yo),
    llegaron(["propuesta"], d, h, yo),
    llegaron(["ganado"], d, h, yo),
  ]);
  return { desde: d, hasta: h, contactados, respondieron, reuniones, propuestas, ganados };
}

export async function ventasHoy(actor: Actor, f: { mias: boolean; ahora: Date; finDelDia: Date }): Promise<VentasHoy> {
  const yo = actor.usuario.id;
  const [resp, hoyMismo, sinOp, semana, borradores] = await Promise.all([
    respondieron({ yo, mias: f.mias }),
    // Solo la ventana de hoy: con un tope sobre «todo lo que vence antes de esta noche», muchas vencidas viejas dejarían fuera las de hoy.
    listarOportunidades({ abiertas: true, vencenDesde: f.ahora.toISOString(), vencenAntes: f.finDelDia.toISOString(), deONadie: f.mias ? yo : null, limite: 200 }),
    sinOportunidad(),
    semanaVendedor({ yo, mias: f.mias, ahora: f.ahora }),
    listarBorradores(actor, { deONadie: f.mias ? yo : null }),
  ]);
  return { respondieron: resp, vencen_hoy: hoyMismo, sin_oportunidad: sinOp, semana, borradores };
}
