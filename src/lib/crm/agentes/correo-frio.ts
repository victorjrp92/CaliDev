import { sql } from "@/lib/db";
import { abrirBuzon, hayBuzon } from "../prospeccion/buzon";
import { type Envio, enviarSiguiente } from "../prospeccion/envio";
import { leerRespuestas } from "../prospeccion/respuestas";
import { actorDeAgente } from "./identidad";

/** Cada 15 minutos: primero lee, después escribe. Sin haber leído no se envía: insistirle a quien ya contestó es lo que no puede pasar. */
export async function correoFrio(ahora = new Date()): Promise<{ estado: "sin_buzon" } | (Envio & { nuevas: number; errores: string[] })> {
  if (!hayBuzon()) return { estado: "sin_buzon" };
  try {
    const agente = await actorDeAgente("prospeccion");
    const buzon = await abrirBuzon();
    const leido = await leerRespuestas(agente, buzon);
    const envio = await enviarSiguiente(agente, buzon, ahora);
    const error = [envio.error, ...leido.errores].filter(Boolean).join(" · ").slice(0, 1000) || null;
    await sql`UPDATE crm_correo_frio_estado SET ultima_at = NOW(), ultimo_error = ${error} WHERE id = 1`;
    return { ...envio, ...leido };
  } catch (e) {
    await sql`UPDATE crm_correo_frio_estado SET ultimo_error = ${(e as Error).message.slice(0, 1000)} WHERE id = 1`;
    throw e;
  }
}
