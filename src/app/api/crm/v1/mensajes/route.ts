import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { enviarCorreoA, listarMensajes } from "@/lib/crm/mensajes";

export const GET = api(async (request) => {
  const a = await requerir(request, "contactos:leer");
  const q = consulta(request);
  return ok({ mensajes: await listarMensajes(a, { personaId: q.entero("persona_id"), oportunidadId: q.entero("oportunidad_id"), hilo: q.texto("hilo") }) });
});

/** Correo 1:1 a una persona. Con baja, 409; si Resend falla, 502 y queda en el historial como fallido. */
export const POST = api(async (request) => {
  const a = await requerir(request, "mensajes:enviar");
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({
    estado: 201,
    cuerpo: { mensaje: await enviarCorreoA(a, { personaId: b.persona_id, oportunidadId: b.oportunidad_id, asunto: b.asunto, cuerpo: b.cuerpo, plantillaId: b.plantilla_id, hilo: b.hilo, categoria: b.categoria }) },
  }));
});
