import { sql } from "@/lib/db";
import { ajuste, asegurarEsquema as asegurarSocial, evento, fijarAjuste } from "@/lib/social/db";
import { pausarChat, responderChat } from "@/lib/social/responder";
import { type Actor, ErrorCrm } from "../actor";
import { auditar } from "../auditoria";
import { ETAPAS_ABIERTAS } from "../etapas";
import { exigir, puede } from "../guardia";
import { type Categoria, enviarCorreoA } from "../mensajes";
import { editarOportunidad } from "../oportunidades";
import { conversacion, conversacionPorId, type Conversacion, type Detalle, motivoNoEscribir } from "./conversaciones";
import { despacharWhatsApp, hayWhatsApp, MAXIMO_WHATSAPP } from "./whatsapp";

/** Lo que una persona hace en la bandeja: responder, tomar, devolver al agente, cerrar la espera. */

/** Letras que admite una respuesta en cada canal. */
export const MAXIMO: Record<Conversacion["canal"], number> = { whatsapp: MAXIMO_WHATSAPP, instagram: 1000, correo: 5000 };

/**
 * Una conversación de nadie queda a nombre de quien la toma, y con ella sus
 * ventas abiertas sin responsable. Si dos la toman a la vez, gana la primera.
 */
async function tomar(actor: Actor, c: Conversacion): Promise<void> {
  const yo = actor.usuario.id;
  const r = await sql`
    UPDATE crm_conversaciones c SET responsable_id = ${yo}, updated_at = NOW()
    WHERE c.id = ${c.id} AND NOT EXISTS (SELECT 1 FROM crm_usuarios u WHERE u.id = c.responsable_id AND u.activo AND u.tipo = 'humano' AND u.id <> ${yo})`;
  if (!r.rowCount) {
    const otro = (await sql<{ nombre: string }>`SELECT u.nombre FROM crm_conversaciones c JOIN crm_usuarios u ON u.id = c.responsable_id WHERE c.id = ${c.id}`).rows[0];
    throw new ErrorCrm(409, "ya_tomada", `La acaba de tomar ${otro?.nombre ?? "otra persona"}.`);
  }
  await auditar(actor, "tomar_conversacion", "conversacion", c.id, { responsable_id: null }, { responsable_id: yo });
  if (!c.persona_id) return;
  const ventas = await sql<{ id: number }>`
    SELECT id FROM crm_oportunidades WHERE persona_id = ${c.persona_id} AND responsable_id IS NULL AND etapa = ANY(${ETAPAS_ABIERTAS as string[]}::text[])`;
  for (const o of ventas.rows) await editarOportunidad(actor, o.id, { responsableId: yo });
}

/** `usuarioId` null la deja sin dueño. Repartir a otros es de quien tiene `ventas:asignar`; los demás solo toman una de nadie. */
export async function asignarConversacion(actor: Actor, id: number, usuarioId: number | null): Promise<Detalle> {
  exigir(actor, "mensajes:enviar");
  const c = await conversacionPorId(actor, id);
  if (usuarioId === actor.usuario.id && c.responsable_id === null) {
    await tomar(actor, c);
  } else if (usuarioId !== c.responsable_id) {
    exigir(actor, "ventas:asignar");
    if (usuarioId !== null && !(await sql`SELECT 1 FROM crm_usuarios WHERE id = ${usuarioId} AND activo AND tipo = 'humano'`).rows[0]) {
      throw new ErrorCrm(400, "campo_invalido", "Esa persona no existe o está desactivada.", "responsable_id");
    }
    await sql`UPDATE crm_conversaciones SET responsable_id = ${usuarioId}, updated_at = NOW() WHERE id = ${id}`;
    await auditar(actor, "asignar_conversacion", "conversacion", id, { responsable_id: c.responsable_id }, { responsable_id: usuarioId });
  }
  return conversacion(actor, id);
}

/** Callar al agente en esta conversación, o devolvérsela. */
export async function pausarConversacion(actor: Actor, id: number, pausado: boolean): Promise<Detalle> {
  exigir(actor, "mensajes:enviar");
  const c = await conversacionPorId(actor, id);
  if (!c.tiene_agente) throw new ErrorCrm(409, "sin_agente", "En esta conversación no contesta ningún agente.");
  await callar(c, pausado ? "Lo pausó una persona" : null);
  await auditar(actor, pausado ? "pausar_asistente" : "devolver_asistente", "conversacion", id, null, { canal: c.canal });
  return conversacion(actor, id);
}

/** `motivo` null: el agente vuelve. */
async function callar(c: Conversacion, motivo: string | null) {
  if (c.canal === "instagram") await pausarChat(c.clave, motivo !== null);
  await sql`
    UPDATE crm_conversaciones SET pausado_at = CASE WHEN ${motivo}::text IS NULL THEN NULL ELSE COALESCE(pausado_at, NOW()) END,
      pausa_motivo = CASE WHEN ${motivo}::text IS NULL THEN NULL ELSE COALESCE(pausa_motivo, ${motivo}) END, updated_at = NOW() WHERE id = ${c.id}`;
}

/** «No hace falta responder»: deja de esperar hasta que vuelva a escribir. */
export async function cerrarEspera(actor: Actor, id: number): Promise<Detalle> {
  exigir(actor, "mensajes:enviar");
  const c = await conversacionPorId(actor, id);
  await sql`UPDATE crm_conversaciones SET resuelta_at = NOW(), updated_at = NOW() WHERE id = ${c.id}`;
  await auditar(actor, "cerrar_espera", "conversacion", id, { espera_desde: c.espera_desde }, null);
  return conversacion(actor, id);
}

export async function responder(actor: Actor, id: number, texto: string): Promise<Detalle> {
  exigir(actor, "mensajes:enviar");
  const c = await conversacionPorId(actor, id);
  const t = texto.trim();
  if (!t) throw new ErrorCrm(400, "campo_requerido", "Escribe la respuesta.", "texto");
  if (t.length > MAXIMO[c.canal]) throw new ErrorCrm(400, "campo_invalido", `Máximo ${MAXIMO[c.canal]} caracteres.`, "texto");
  const no = await motivoNoEscribir(actor, c);
  if (no) throw new ErrorCrm(409, "no_se_puede_escribir", no);
  if (c.responsable_id === null) await tomar(actor, c);
  // Primero se calla el agente: así no contesta a la vez que la persona.
  if (c.tiene_agente) await callar(c, "Respondió una persona");

  if (c.canal === "whatsapp") await despacharWhatsApp(actor, c.clave, t);
  else if (c.canal === "instagram") {
    const fallo = await responderChat(c.clave, t);
    if (fallo) throw new ErrorCrm(fallo.estado, "instagram_fallo", fallo.error);
    await auditar(actor, "enviar_instagram", "conversacion", id, null, { persona_id: c.persona_id });
  } else await responderCorreo(actor, c, t);
  return conversacion(actor, id);
}

async function responderCorreo(actor: Actor, c: Conversacion, cuerpo: string) {
  const u = (await sql<{ asunto: string | null; categoria: Categoria; oportunidad_id: number | null }>`
    SELECT (ARRAY_AGG(asunto ORDER BY id DESC) FILTER (WHERE asunto <> ''))[1] AS asunto, (ARRAY_AGG(categoria ORDER BY id DESC))[1] AS categoria,
      (ARRAY_AGG(m.oportunidad_id ORDER BY id DESC) FILTER (WHERE EXISTS (SELECT 1 FROM crm_oportunidades o WHERE o.id = m.oportunidad_id AND o.persona_id = ${c.persona_id})))[1] AS oportunidad_id
    FROM crm_mensajes m WHERE canal = 'correo' AND hilo = ${c.clave}`).rows[0];
  const asunto = (u.asunto ?? "Tu mensaje").trim();
  await enviarCorreoA(actor, {
    personaId: c.persona_id, oportunidadId: u.oportunidad_id, hilo: c.clave, categoria: u.categoria, cuerpo,
    asunto: /^re:/i.test(asunto) ? asunto : `Re: ${asunto}`,
  });
}

/* ---------- Interruptor por canal ---------- */

/** `simulacion`: el agente de Instagram decide pero no envía nada (se cambia en /social). */
export type EstadoCanales = { whatsapp: { conectado: boolean; activo: boolean }; instagram: { activo: boolean; simulacion: boolean } };

export async function estadoCanales(): Promise<EstadoCanales> {
  await asegurarSocial();
  const w = (await sql<{ p: string | null }>`SELECT agente_pausado_at AS p FROM crm_canales WHERE canal = 'whatsapp'`).rows[0];
  return { whatsapp: { conectado: hayWhatsApp(), activo: !w?.p }, instagram: { activo: (await ajuste("pausado")) !== "1", simulacion: (await ajuste("simulacion")) === "1" } };
}

export async function pausarCanal(actor: Actor, canal: string, pausado: boolean): Promise<EstadoCanales> {
  exigir(actor, "flujos:editar");
  await asegurarSocial();
  if (canal === "instagram") {
    // El mismo interruptor de /social: apaga comentarios, mensajes y métricas.
    await fijarAjuste("pausado", pausado ? "1" : "0");
    await evento(pausado ? "Agente pausado desde el CRM" : "Agente reanudado desde el CRM");
  } else if (canal === "whatsapp") {
    await sql`INSERT INTO crm_canales (canal, agente_pausado_at) VALUES ('whatsapp', ${pausado ? new Date().toISOString() : null})
      ON CONFLICT (canal) DO UPDATE SET agente_pausado_at = EXCLUDED.agente_pausado_at`;
  } else throw new ErrorCrm(400, "campo_invalido", "canal: whatsapp o instagram.", "canal");
  await auditar(actor, pausado ? "pausar_canal" : "reanudar_canal", "canal", canal, null, null);
  return estadoCanales();
}

/** A quién se le puede asignar una conversación. */
export async function quienesAtienden(actor: Actor): Promise<{ id: number; nombre: string }[]> {
  if (!puede(actor, "ventas:asignar")) return [];
  return (await sql<{ id: number; nombre: string }>`SELECT id, nombre FROM crm_usuarios WHERE activo AND tipo = 'humano' ORDER BY nombre`).rows;
}
