import { createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "../actor";
import { auditar } from "../auditoria";
import { mensajePorId, type Mensaje } from "../mensajes";
import { crearOportunidad } from "../oportunidades";
import { crearPersona, enlazar, personaPorRef } from "../personas";

/**
 * WhatsApp por la API oficial de Meta (spec-ventas-agentico.md §4.3), con una
 * línea propia de Cali Dev. Los mensajes viven en `crm_mensajes`, un hilo por
 * persona (`wa:<quién>`). Sin las cuatro variables, la bandeja lo dice y sigue
 * con los otros canales.
 *
 * Quien escribe llega con su teléfono o, si usa nombre de usuario, solo con un
 * identificador de Meta («US.1349…»); se le responde a lo mismo con lo que llegó.
 */
const API = "https://graph.facebook.com/v27.0";
export const VENTANA_MS = 24 * 3600e3;
export const MAXIMO_WHATSAPP = 4096;

export const hayWhatsApp = () =>
  ["WHATSAPP_TOKEN", "WHATSAPP_NUMERO_ID", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFICACION"].every((k) => Boolean(process.env[k]));

/* ---------- Proveedor ---------- */

export type EnvioWhatsApp = (para: string, texto: string) => Promise<string>;

const real: EnvioWhatsApp = async (para, texto) => {
  if (!hayWhatsApp()) throw new ErrorCrm(503, "whatsapp_sin_conectar", "WhatsApp todavía no está conectado.");
  const r = await fetch(`${API}/${process.env.WHATSAPP_NUMERO_ID}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", ...(/^\d+$/.test(para) ? { to: para } : { recipient: para }), type: "text", text: { body: texto } }),
    signal: AbortSignal.timeout(20_000),
  });
  const j = (await r.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { code?: number; message?: string } };
  const id = j.messages?.[0]?.id;
  if (!r.ok || !id) throw new Error(`Meta respondió ${r.status}${j.error ? ` (${j.error.code}): ${j.error.message}` : ""}`.slice(0, 300));
  return id;
};
let actual = real;
/** Pruebas: un WhatsApp de mentira. */
export function usarWhatsApp(fn: EnvioWhatsApp | null) {
  actual = fn ?? real;
}

/* ---------- Webhook: firma y verificación ---------- */

const iguales = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

export const firmarWhatsApp = (crudo: string, secreto: string) => `sha256=${createHmac("sha256", secreto).update(crudo).digest("hex")}`;

export function firmaWhatsAppValida(crudo: string, firma: string | null): boolean {
  const secreto = process.env.WHATSAPP_APP_SECRET;
  return Boolean(secreto && firma) && iguales(firma!, firmarWhatsApp(crudo, secreto!));
}

/** Meta comprueba la dirección una vez, al conectarla: se le devuelve su reto solo si trae nuestra palabra. */
export function retoWhatsApp(q: URLSearchParams): string | null {
  const esperado = process.env.WHATSAPP_VERIFICACION;
  const dado = q.get("hub.verify_token");
  return esperado && dado && q.get("hub.mode") === "subscribe" && iguales(dado, esperado) ? q.get("hub.challenge") : null;
}

/* ---------- Entrantes ---------- */

type Entrante = {
  id?: string; from?: string; from_user_id?: string; timestamp?: string; type?: string;
  text?: { body?: string }; button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  image?: { caption?: string }; video?: { caption?: string }; document?: { caption?: string };
};
type Estado = { id?: string; status?: string; timestamp?: string; errors?: { code?: number; title?: string; error_data?: { details?: string } }[] };
type Contacto = { wa_id?: string; user_id?: string; profile?: { name?: string } };
export type AvisoWhatsApp = { entry?: { changes?: { field?: string; value?: { messages?: Entrante[]; statuses?: Estado[]; contacts?: Contacto[]; metadata?: { phone_number_id?: string } } }[] }[] };

const TIPOS: Record<string, string> = { audio: "un audio", image: "una imagen", video: "un video", document: "un documento", sticker: "un sticker", location: "una ubicación", contacts: "un contacto" };
/** Lo que no es texto se guarda dicho entre corchetes; el asistente lo pasa a una persona. */
export const NO_ES_TEXTO = /^\[Mandó /;

function cuerpoDe(m: Entrante): string {
  const t = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title;
  if (t?.trim()) return t.trim().slice(0, 20000);
  const pie = m.image?.caption ?? m.video?.caption ?? m.document?.caption;
  return `[Mandó ${TIPOS[m.type ?? ""] ?? "algo que no se puede leer aquí"}]${pie ? ` ${pie.slice(0, 2000)}` : ""}`;
}

/**
 * La persona que escribe: por su identificador de Meta, por su número, o una nueva con su oportunidad.
 * shortcut: dos primeros mensajes de alguien nuevo en el mismo instante podrían crear dos fichas, pasar a un número único por persona si llega a verse.
 */
async function quienEscribe(numero: string | null, usuarioId: string | null, nombre: string | null): Promise<{ personaId: number; oportunidadId: number | null }> {
  let personaId = usuarioId ? await personaPorRef("whatsapp", usuarioId) : null;
  // Los teléfonos escritos a mano suelen venir sin el 57 de Colombia.
  const local = numero && /^57\d{10}$/.test(numero) ? numero.slice(2) : numero;
  if (!personaId && numero) {
    personaId = (await sql<{ id: number }>`SELECT id FROM crm_personas WHERE whatsapp IN (${numero}, ${local}) AND fusionada_en IS NULL ORDER BY id LIMIT 1`).rows[0]?.id ?? null;
  }
  let oportunidadId: number | null = null;
  if (!personaId) {
    const p = await crearPersona(null, { nombre: nombre?.trim().slice(0, 120) || (numero ? `WhatsApp ${numero.slice(-4)}` : "Alguien por WhatsApp"), whatsapp: numero, origen: "whatsapp" });
    personaId = p.id;
    const manana = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    oportunidadId = (await crearOportunidad(null, { titulo: `Nuevo contacto por WhatsApp · ${p.nombre}`, personaId, etapa: "nuevo", proximoPaso: "Responder en la bandeja", proximoPasoAt: manana, origen: "whatsapp" })).id;
  }
  if (usuarioId) await enlazar(personaId, "whatsapp", usuarioId);
  return { personaId, oportunidadId };
}

export type NuevoWhatsApp = { conversacionId: number; mensajeId: number };

async function guardarEntrante(m: Entrante, contactos: Contacto[]): Promise<NuevoWhatsApp | null> {
  // Una reacción (👍) no es un mensaje que haya que atender.
  if (!m.id || m.type === "reaction") return null;
  if ((await sql`SELECT 1 FROM crm_mensajes WHERE canal = 'whatsapp' AND proveedor_id = ${m.id}`).rows[0]) return null;
  const c = contactos.find((x) => (m.from && x.wa_id === m.from) || (m.from_user_id && x.user_id === m.from_user_id)) ?? contactos[0];
  const numero = m.from?.replace(/\D/g, "") || null;
  const usuarioId = m.from_user_id ?? c?.user_id ?? null;
  const de = numero ?? usuarioId;
  if (!de) return null;
  const { personaId, oportunidadId } = await quienEscribe(numero, usuarioId, c?.profile?.name ?? null);
  const previo = (await sql<{ hilo: string; oportunidad_id: number | null }>`
    SELECT hilo, oportunidad_id FROM crm_mensajes WHERE canal = 'whatsapp' AND persona_id = ${personaId} ORDER BY id DESC LIMIT 1`).rows[0];
  const hilo = previo?.hilo ?? `wa:${de}`;
  const cuando = Number(m.timestamp) > 0 ? new Date(Number(m.timestamp) * 1000) : new Date();
  const ins = (await sql<{ id: number }>`
    INSERT INTO crm_mensajes (canal, sentido, persona_id, oportunidad_id, hilo, de, cuerpo, estado, proveedor_id, created_at)
    VALUES ('whatsapp', 'entrante', ${personaId}, ${oportunidadId ?? previo?.oportunidad_id ?? null}, ${hilo}, ${de}, ${cuerpoDe(m)}, 'recibido', ${m.id}, ${cuando.toISOString()})
    ON CONFLICT (canal, proveedor_id) WHERE proveedor_id IS NOT NULL DO NOTHING RETURNING id`).rows[0];
  if (!ins) return null; // Meta lo mandó dos veces a la vez
  const conv = (await sql<{ id: number }>`
    INSERT INTO crm_conversaciones (canal, clave, persona_id) VALUES ('whatsapp', ${hilo}, ${personaId})
    ON CONFLICT (canal, clave) DO UPDATE SET updated_at = NOW() RETURNING id`).rows[0];
  await auditar(null, "recibir_whatsapp", "mensaje", ins.id, null, { persona_id: personaId });
  return { conversacionId: conv.id, mensajeId: Number(ins.id) };
}

/* ---------- Estados de entrega ---------- */

/** true si se anotó (o ya no importa); false si el mensaje aún no está guardado y conviene que Meta repita. */
async function guardarEstado(s: Estado): Promise<boolean> {
  if (!s.id || !["delivered", "read", "failed"].includes(s.status ?? "")) return true;
  const t = Number(s.timestamp) > 0 ? new Date(Number(s.timestamp) * 1000) : new Date();
  const at = t.toISOString();
  const e = s.errors?.[0];
  const r =
    s.status === "failed" ? await sql`UPDATE crm_mensajes SET estado = 'fallo', error = ${`${e?.title ?? "WhatsApp no lo entregó"}${e?.error_data?.details ? `: ${e.error_data.details}` : ""}${e?.code ? ` (${e.code})` : ""}`.slice(0, 300)} WHERE canal = 'whatsapp' AND proveedor_id = ${s.id}`
    : s.status === "read" ? await sql`UPDATE crm_mensajes SET leido_at = COALESCE(leido_at, ${at}), entregado_at = COALESCE(entregado_at, ${at}) WHERE canal = 'whatsapp' AND proveedor_id = ${s.id}`
    : await sql`UPDATE crm_mensajes SET entregado_at = COALESCE(entregado_at, ${at}) WHERE canal = 'whatsapp' AND proveedor_id = ${s.id}`;
  // El aviso puede ganarle a nuestro propio guardado por unos milisegundos.
  return Boolean(r.rowCount) || Date.now() - t.getTime() > 5 * 60e3;
}

/** Procesa un aviso completo. `repetir`: algo no se pudo guardar; Meta reintenta y lo ya guardado no se duplica. */
export async function recibirWhatsApp(aviso: AvisoWhatsApp): Promise<{ nuevos: NuevoWhatsApp[]; repetir: boolean }> {
  const nuevos: NuevoWhatsApp[] = [];
  let repetir = false;
  for (const { value: v } of (aviso.entry ?? []).flatMap((x) => x.changes ?? [])) {
    if (!v) continue;
    // La misma aplicación de Meta puede tener otros números (el de pruebas): solo cuenta el nuestro.
    if (v.metadata?.phone_number_id && process.env.WHATSAPP_NUMERO_ID && v.metadata.phone_number_id !== process.env.WHATSAPP_NUMERO_ID) continue;
    for (const m of v.messages ?? []) {
      try {
        const n = await guardarEntrante(m, v.contacts ?? []);
        if (n) nuevos.push(n);
      } catch (e) {
        console.error("WhatsApp entrante sin guardar:", e);
        repetir = true;
      }
    }
    for (const s of v.statuses ?? []) if (!(await guardarEstado(s))) repetir = true;
  }
  return { nuevos, repetir };
}

/* ---------- Salientes ---------- */

export type FlujoWhatsApp = "asistente" | "asistente_pase";

/**
 * Manda un texto en una conversación de WhatsApp. Se guarda ANTES de enviar: si
 * Meta falla queda «fallo» en el historial y no se pierde lo escrito. Quien
 * llama ya comprobó el permiso.
 */
export async function despacharWhatsApp(actor: Actor, clave: string, texto: string, flujo: FlujoWhatsApp | null = null): Promise<Mensaje> {
  const u = (await sql<{ persona_id: number; oportunidad_id: number | null; de: string; created_at: string; baja: string | null }>`
    SELECT m.persona_id, m.oportunidad_id, m.de, m.created_at, p.baja_whatsapp_at AS baja FROM crm_mensajes m JOIN crm_personas p ON p.id = m.persona_id
    WHERE m.canal = 'whatsapp' AND m.hilo = ${clave} AND m.sentido = 'entrante' ORDER BY m.created_at DESC, m.id DESC LIMIT 1`).rows[0];
  if (!u) throw new ErrorCrm(409, "sin_mensaje", "Solo se puede responder a quien ya nos escribió por WhatsApp.");
  const llego = Date.parse(u.created_at);
  if (Date.now() - llego >= VENTANA_MS) throw new ErrorCrm(409, "fuera_de_ventana", "Pasaron más de 24 horas desde su último mensaje: WhatsApp no deja escribirle hasta que vuelva a escribir.");
  // Si volvió a escribir después de pedir la baja, se le puede contestar esa vez.
  if (u.baja && Date.parse(u.baja) >= llego) throw new ErrorCrm(409, "con_baja", "Pidió que no le escribamos por WhatsApp.");
  const id = (await sql<{ id: number }>`
    INSERT INTO crm_mensajes (canal, sentido, persona_id, oportunidad_id, autor_id, hilo, para, cuerpo, estado, flujo)
    VALUES ('whatsapp', 'saliente', ${u.persona_id}, ${u.oportunidad_id}, ${actor.usuario.id}, ${clave}, ${u.de}, ${texto}, 'enviando', ${flujo}) RETURNING id`).rows[0].id;
  try {
    const wamid = await actual(u.de, texto);
    await sql`UPDATE crm_mensajes SET estado = 'enviado', proveedor_id = ${wamid} WHERE id = ${id}`;
  } catch (e) {
    const error = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    await sql`UPDATE crm_mensajes SET estado = 'fallo', error = ${error} WHERE id = ${id}`;
    await auditar(actor, "whatsapp_fallo", "mensaje", id, null, { persona_id: u.persona_id, error });
    if (e instanceof ErrorCrm) throw e;
    throw new ErrorCrm(502, "whatsapp_fallo", `WhatsApp no aceptó el mensaje: ${error}`);
  }
  await auditar(actor, "enviar_whatsapp", "mensaje", id, null, { persona_id: u.persona_id, flujo });
  return (await mensajePorId(id))!;
}
