import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Resend para los mensajes del CRM (8-dic-2026): enviar con remitente propio
 * (cualquier dirección de calidev.dev, dominio verificado), leer un correo
 * recibido y verificar la firma del webhook. Aparte de
 * `delegar/correos/enviar.ts` porque aquí hace falta el id del envío y el
 * remitente de cada persona, y porque las pruebas cambian el transporte.
 *
 * Docs (leídas el 8-dic-2026): POST /emails; GET /emails/receiving/{id} trae
 * text, html, from, to, subject, message_id; el webhook `email.received` solo
 * trae metadatos (data.email_id, from, to, subject). La firma es la de Svix
 * (cabeceras svix-id, svix-timestamp, svix-signature).
 */
export type Salida = { de: string; para: string; responderA: string | null; asunto: string; texto: string; html: string; cabeceras?: Record<string, string> };
export type Recibido = { id: string; de: string; para: string[]; asunto: string | null; texto: string | null; html: string | null; messageId: string | null };

export type Transporte = {
  enviar: (s: Salida) => Promise<{ id: string }>;
  leerRecibido: (id: string) => Promise<Recibido>;
};

const API = "https://api.resend.com";

function clave(): string {
  const k = process.env.RESEND_API_KEY;
  if (!k) throw new Error("Falta RESEND_API_KEY.");
  return k;
}

const real: Transporte = {
  async enviar(s) {
    const res = await fetch(`${API}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${clave()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: s.de, to: [s.para], subject: s.asunto, text: s.texto, html: s.html,
        ...(s.responderA ? { reply_to: s.responderA } : {}),
        ...(s.cabeceras ? { headers: s.cabeceras } : {}),
      }),
    });
    const cuerpo = await res.text();
    if (!res.ok) throw new Error(`Resend respondió ${res.status}: ${cuerpo.slice(0, 300)}`);
    const id = (JSON.parse(cuerpo) as { id?: string }).id;
    if (!id) throw new Error("Resend no devolvió id.");
    return { id };
  },
  async leerRecibido(id) {
    const res = await fetch(`${API}/emails/receiving/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${clave()}` } });
    if (!res.ok) throw new Error(`Resend respondió ${res.status} al leer el correo ${id}.`);
    const j = (await res.json()) as { id: string; from: string; to?: string[] | string; subject?: string | null; text?: string | null; html?: string | null; message_id?: string | null };
    return { id: j.id, de: j.from, para: Array.isArray(j.to) ? j.to : j.to ? [j.to] : [], asunto: j.subject ?? null, texto: j.text ?? null, html: j.html ?? null, messageId: j.message_id ?? null };
  },
};

let transporte: Transporte = real;
/** Las pruebas cambian el transporte para no llamar a Resend. */
export function usarTransporte(t: Transporte | null) {
  transporte = t ?? real;
}
export const resend = () => transporte;

/** Tolerancia de la firma: un webhook de hace más de 5 minutos se rechaza (repetición). */
const TOLERANCIA_S = 5 * 60;

/**
 * Firma de Svix: HMAC-SHA256 de `${id}.${timestamp}.${cuerpo}` con el secreto
 * (la parte en base64 después de `whsec_`), en base64; la cabecera trae una o
 * más firmas `v1,<base64>` separadas por espacios.
 */
export function firmaValida(secreto: string, h: { id: string | null; timestamp: string | null; firma: string | null }, cuerpo: string, ahora = new Date()): boolean {
  if (!secreto || !h.id || !h.timestamp || !h.firma) return false;
  const ts = Number(h.timestamp);
  if (!Number.isFinite(ts) || Math.abs(ahora.getTime() / 1000 - ts) > TOLERANCIA_S) return false;
  const llave = Buffer.from(secreto.startsWith("whsec_") ? secreto.slice(6) : secreto, "base64");
  const esperada = createHmac("sha256", llave).update(`${h.id}.${h.timestamp}.${cuerpo}`).digest();
  return h.firma.split(" ").some((parte) => {
    const [version, b64] = parte.split(",");
    if (version !== "v1" || !b64) return false;
    const dada = Buffer.from(b64, "base64");
    return dada.length === esperada.length && timingSafeEqual(dada, esperada);
  });
}

/** Para las pruebas: firma un cuerpo como lo haría Svix. */
export function firmar(secreto: string, id: string, timestamp: string, cuerpo: string): string {
  const llave = Buffer.from(secreto.startsWith("whsec_") ? secreto.slice(6) : secreto, "base64");
  return `v1,${createHmac("sha256", llave).update(`${id}.${timestamp}.${cuerpo}`).digest("base64")}`;
}
