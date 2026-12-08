import { sql } from "@/lib/db";
import { auditar } from "../auditoria";
import { ETAPAS_ABIERTAS } from "../etapas";
import { flujoPorTipo } from "../flujos";
import { rellenar } from "../plantilla-texto";
import { actorDeAgente } from "./identidad";

/**
 * Agente de seguimiento (ola 4 del 8-dic-2026): cada lead abierto con correo
 * que lleva `dias` sin movimiento (sin mensajes en ningún sentido, sin cambios
 * y sin un próximo paso futuro) recibe un borrador en Hoy. El texto es la
 * plantilla de su etapa si está activa; si no, el del flujo. No envía nada:
 * el borrador lo manda una persona con un clic.
 */
export type ResultadoSeguimiento = { omitido?: "inactivo"; revisadas: number; borradores: number };

type Frio = { id: number; etapa: string; persona_id: number; persona: string; empresa: string | null; responsable: string | null };

export async function prepararBorradores(ahora = new Date(), limite = 50): Promise<ResultadoSeguimiento> {
  const f = await flujoPorTipo("seguimiento");
  if (!f.activo) return { omitido: "inactivo", revisadas: 0, borradores: 0 };
  const actor = await actorDeAgente("seguimiento");
  const corte = new Date(ahora.getTime() - f.dias * 864e5).toISOString();
  const frios = await sql<Frio>`
    SELECT o.id, o.etapa, o.persona_id, p.nombre AS persona, e.nombre AS empresa, u.nombre AS responsable
    FROM crm_oportunidades o JOIN crm_personas p ON p.id = o.persona_id AND p.fusionada_en IS NULL
    LEFT JOIN crm_empresas e ON e.id = p.empresa_id LEFT JOIN crm_usuarios u ON u.id = o.responsable_id
    WHERE o.etapa = ANY(${ETAPAS_ABIERTAS}::text[]) AND p.baja_comercial_at IS NULL AND p.correo LIKE '%_@_%'
      AND o.updated_at < ${corte}
      AND (o.proximo_paso_at IS NULL OR o.proximo_paso_at < ${ahora.toISOString()})
      AND NOT EXISTS (SELECT 1 FROM crm_mensajes m WHERE m.persona_id = o.persona_id AND m.estado <> 'fallo' AND m.created_at >= ${corte})
      AND NOT EXISTS (SELECT 1 FROM crm_borradores b WHERE b.oportunidad_id = o.id AND (b.estado = 'pendiente' OR b.created_at >= ${corte}))
    ORDER BY o.updated_at, o.id LIMIT ${limite}`;
  const plantillas = new Map(
    (await sql<{ etapa: string; asunto: string | null; cuerpo: string }>`
      SELECT etapa, asunto, cuerpo FROM crm_plantillas WHERE clave LIKE 'venta:%' AND activa AND canal = 'correo'`).rows.map((p) => [p.etapa, p]),
  );
  let borradores = 0;
  for (const o of frios.rows) {
    const p = plantillas.get(o.etapa);
    const datos = { nombre: o.persona, empresa: o.empresa, vendedor: o.responsable };
    const asunto = rellenar(p?.asunto || f.asunto, datos);
    const cuerpo = rellenar(p?.cuerpo || f.cuerpo, datos);
    const r = await sql<{ id: number }>`
      INSERT INTO crm_borradores (flujo, persona_id, oportunidad_id, asunto, cuerpo)
      VALUES ('seguimiento', ${o.persona_id}, ${o.id}, ${asunto}, ${cuerpo})
      ON CONFLICT (oportunidad_id) WHERE estado = 'pendiente' DO NOTHING RETURNING id`;
    if (!r.rows[0]) continue;
    borradores++;
    await auditar(actor, "crear", "borrador", r.rows[0].id, null, { oportunidad_id: o.id, asunto });
  }
  return { revisadas: frios.rows.length, borradores };
}
