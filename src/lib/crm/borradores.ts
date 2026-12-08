import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { auditar } from "./auditoria";
import { exigir } from "./guardia";
import { enviarCorreoA } from "./mensajes";

/**
 * Borradores del agente de seguimiento (ola 4 del 8-dic-2026): el agente los
 * deja listos en Hoy y una persona los envía con un clic (con su remitente y
 * su permiso `mensajes:enviar`) o los descarta. El agente nunca los envía.
 */
export type Borrador = {
  id: number;
  flujo: string;
  persona_id: number;
  persona: string;
  empresa: string | null;
  correo: string | null;
  oportunidad_id: number | null;
  oportunidad: string | null;
  etapa: string | null;
  responsable_id: number | null;
  asunto: string;
  cuerpo: string;
  estado: "pendiente" | "enviado" | "descartado";
  mensaje_id: number | null;
  created_at: string;
};

/** Pendientes. `deONadie`: solo los de oportunidades de esa persona o sin responsable. */
export async function listarBorradores(actor: Actor, f: { deONadie?: number | null; limite?: number } = {}): Promise<Borrador[]> {
  exigir(actor, "ventas:leer");
  const yo = f.deONadie ?? null;
  const r = await sql<Borrador>`
    SELECT b.id, b.flujo, b.persona_id, p.nombre AS persona, e.nombre AS empresa, p.correo, b.oportunidad_id, o.titulo AS oportunidad,
      o.etapa, o.responsable_id, b.asunto, b.cuerpo, b.estado, b.mensaje_id, b.created_at
    FROM crm_borradores b JOIN crm_personas p ON p.id = b.persona_id LEFT JOIN crm_empresas e ON e.id = p.empresa_id
    LEFT JOIN crm_oportunidades o ON o.id = b.oportunidad_id
    WHERE b.estado = 'pendiente' AND (${yo}::int IS NULL OR o.responsable_id IS NULL OR o.responsable_id = ${yo})
    ORDER BY b.created_at, b.id LIMIT ${f.limite ?? 50}`;
  return r.rows;
}

async function borradorPorId(id: number) {
  return (await sql<{ id: number; persona_id: number; oportunidad_id: number | null; asunto: string; cuerpo: string; estado: string }>`
    SELECT id, persona_id, oportunidad_id, asunto, cuerpo, estado FROM crm_borradores WHERE id = ${id}`).rows[0];
}

/**
 * Enviar con un clic (el texto se puede retocar antes). Se toma el borrador
 * primero (pendiente → enviado) para que dos clics no manden dos correos; si
 * el correo no sale, vuelve a pendiente.
 */
export async function enviarBorrador(actor: Actor, id: number, d: { asunto?: unknown; cuerpo?: unknown } = {}): Promise<{ borrador_id: number; mensaje_id: number }> {
  exigir(actor, "mensajes:enviar");
  const b = await borradorPorId(id);
  if (!b) throw new ErrorCrm(404, "no_existe", `No hay borrador ${id}.`);
  const tomado = await sql`
    UPDATE crm_borradores SET estado = 'enviado', decidido_por = ${actor.usuario.id}, decidido_at = NOW()
    WHERE id = ${id} AND estado = 'pendiente' RETURNING id`;
  if (!tomado.rows[0]) throw new ErrorCrm(409, "ya_decidido", "Ese borrador ya se envió o se descartó.");
  const asunto = typeof d.asunto === "string" && d.asunto.trim() ? d.asunto : b.asunto;
  const cuerpo = typeof d.cuerpo === "string" && d.cuerpo.trim() ? d.cuerpo : b.cuerpo;
  let mensajeId: number;
  try {
    mensajeId = (await enviarCorreoA(actor, { personaId: b.persona_id, oportunidadId: b.oportunidad_id, asunto, cuerpo, categoria: "comercial" })).id;
  } catch (e) {
    await sql`UPDATE crm_borradores SET estado = 'pendiente', decidido_por = NULL, decidido_at = NULL WHERE id = ${id}`;
    throw e;
  }
  await sql`UPDATE crm_borradores SET mensaje_id = ${mensajeId} WHERE id = ${id}`;
  await auditar(actor, "enviar", "borrador", id, null, { mensaje_id: mensajeId, editado: asunto !== b.asunto || cuerpo !== b.cuerpo });
  return { borrador_id: id, mensaje_id: mensajeId };
}

export async function descartarBorrador(actor: Actor, id: number): Promise<void> {
  exigir(actor, "ventas:escribir");
  const r = await sql`
    UPDATE crm_borradores SET estado = 'descartado', decidido_por = ${actor.usuario.id}, decidido_at = NOW()
    WHERE id = ${id} AND estado = 'pendiente' RETURNING id`;
  if (!r.rows[0]) {
    if (!(await borradorPorId(id))) throw new ErrorCrm(404, "no_existe", `No hay borrador ${id}.`);
    throw new ErrorCrm(409, "ya_decidido", "Ese borrador ya se envió o se descartó.");
  }
  await auditar(actor, "descartar", "borrador", id, null, null);
}
