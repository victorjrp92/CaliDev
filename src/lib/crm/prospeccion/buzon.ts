import { herramienta } from "@/lib/social/composio";

/**
 * El buzón del correo en frío: una cuenta de Gmail aparte, conectada en
 * Composio, cuya dirección va en BUZON_PROSPECCION. Sin ella no se intenta nada.
 */
export type Recibido = { id: string; hilo: string; de: string; asunto: string; texto: string; fecha: Date };
export type Buzon = {
  direccion: string;
  enviar(m: { para: string; asunto: string; texto: string; hilo: string | null }): Promise<{ id: string; hilo: string }>;
  /** De los más nuevos a los más viejos. */
  pagina(token: string | null): Promise<{ mensajes: Recibido[]; siguiente: string | null }>;
};

let falso: (() => Promise<Buzon>) | null = null;
/** Para las pruebas: ningún correo sale de verdad. */
export function usarBuzon(fn: typeof falso) {
  falso = fn;
}

const direccionPropia = () => process.env.BUZON_PROSPECCION?.trim().toLowerCase() || null;
export const hayBuzon = () => Boolean(falso || direccionPropia());

export async function abrirBuzon(): Promise<Buzon> {
  if (falso) return falso();
  const direccion = direccionPropia();
  if (!direccion) throw new Error("Falta BUZON_PROSPECCION: no hay buzón para el correo en frío.");
  if (/@(.+\.)?calidev\.dev$/.test(direccion)) throw new Error("El correo en frío no puede salir de calidev.dev: si lo marcan como spam, caen también los correos a clientes.");
  const gmail = async (slug: string, argumentos: Record<string, unknown>) => {
    const r = await herramienta(slug, argumentos, direccion);
    return r.response_data ?? r;
  };
  // Con varias cuentas conectadas, Composio usa la predeterminada: se comprueba que abrió la correcta antes de tocar nada.
  const perfil = await gmail("GMAIL_GET_PROFILE", { user_id: "me" });
  if (String(perfil.emailAddress ?? "").toLowerCase() !== direccion) throw new Error(`Composio no abrió ${direccion}. Conéctala con esa misma dirección como alias.`);

  return {
    direccion,
    async enviar({ para, asunto, texto, hilo }) {
      const r = hilo
        ? await gmail("GMAIL_REPLY_TO_THREAD", { thread_id: hilo, recipient_email: para, message_body: texto, is_html: false, include_signature: false, timezone: "America/Bogota" })
        : await gmail("GMAIL_SEND_EMAIL", { recipient_email: para, subject: asunto, body: texto, is_html: false, include_signature: false });
      if (!r.id || !r.threadId) throw new Error("Gmail no confirmó el envío.");
      return { id: r.id, hilo: r.threadId };
    },
    async pagina(token) {
      const pedir = (max_results: number) =>
        gmail("GMAIL_FETCH_EMAILS", { query: "newer_than:30d -from:me -in:trash", include_spam_trash: true, include_payload: false, max_results, ...(token && { page_token: token }) });
      // Si la página es grande, Composio la recorta y falla: entonces de a uno.
      const r = await pedir(5).catch((e: Error) => (e.message.includes("vista previa") ? pedir(1) : Promise.reject(e)));
      const mensajes = ((r.messages ?? []) as Record<string, string | undefined>[]).flatMap((m) => {
        if (!m.messageId || !m.threadId) return [];
        const fecha = new Date(m.messageTimestamp ?? "");
        return [{ id: m.messageId, hilo: m.threadId, de: m.sender ?? "", asunto: m.subject ?? "", texto: m.messageText ?? "", fecha: Number.isNaN(fecha.getTime()) ? new Date() : fecha }];
      });
      return { mensajes, siguiente: r.nextPageToken || null };
    },
  };
}
