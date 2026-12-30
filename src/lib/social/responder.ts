import { sql } from "@/lib/db";
import { mensajesDe } from "./consultas";
import { guardarMensaje } from "./datos";
import { enviarTexto } from "./instagram";
import { ventanaAbierta } from "./reglas";

/**
 * Lo que hace una persona en un chat de Instagram: responder y callar al agente.
 * Lo usan el panel de /social y la bandeja del CRM, así las dos dejan lo mismo.
 */
let mandarTexto: (igsid: string, texto: string) => Promise<unknown> = enviarTexto;
/** Pruebas: un Instagram de mentira. */
export function usarInstagram(fn: typeof mandarTexto | null) {
  mandarTexto = fn ?? enviarTexto;
}

/** null si salió; si no, por qué y con qué código responder. `mandar` cambia qué se envía (p. ej. con tarjeta). */
export async function responderChat(igsid: string, texto: string, mandar: () => Promise<unknown> = () => mandarTexto(igsid, texto)): Promise<{ estado: number; error: string } | null> {
  const { ultimoDeElla } = await mensajesDe(igsid);
  if (!ultimoDeElla || !ventanaAbierta(ultimoDeElla)) {
    return { estado: 409, error: "La ventana de 24 h está cerrada: Instagram no deja escribirle hasta que escriba de nuevo." };
  }
  try {
    await mandar();
  } catch (e) {
    return { estado: 502, error: `Instagram rechazó el mensaje: ${(e as Error).message.slice(0, 160)}` };
  }
  await guardarMensaje({ id: `victor-${Date.now()}`, igsid, texto, nuestro: true, ts: new Date().toISOString(), origen: "victor" });
  await sql`UPDATE social_mensajes SET estado = 'respondido' WHERE igsid = ${igsid} AND estado = 'revision'`;
  return null;
}

/** Pausar = paso «revision»: el agente solo actúa en los pasos automáticos. */
export async function pausarChat(igsid: string, pausado: boolean): Promise<void> {
  await sql`UPDATE social_personas SET paso = ${pausado ? "revision" : "esperando_texto"}, actualizado = NOW() WHERE igsid = ${igsid}`;
}
