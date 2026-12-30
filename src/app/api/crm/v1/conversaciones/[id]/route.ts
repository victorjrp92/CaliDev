import { ErrorCrm } from "@/lib/crm/actor";
import { asignarConversacion, cerrarEspera, pausarConversacion } from "@/lib/crm/bandeja/acciones";
import { conversacion } from "@/lib/crm/bandeja/conversaciones";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { entero, idDe, ok, textoReq } from "@/lib/crm/http";

export const GET = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "contactos:leer");
  return ok({ conversacion: await conversacion(a, idDe((await ctx.params).id)) });
});

export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "mensajes:enviar");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  const accion = textoReq(b, "accion", 20);
  const responsable = entero(b, "responsable_id");
  if (!["asignar", "pausar", "devolver", "cerrar"].includes(accion)) throw new ErrorCrm(400, "campo_invalido", "accion: asignar, pausar, devolver o cerrar.", "accion");
  if (accion === "asignar" && responsable === undefined) throw new ErrorCrm(400, "campo_requerido", "Falta responsable_id (null la deja sin dueño).", "responsable_id");
  return idempotente(a, request, async () => ({
    estado: 200,
    cuerpo: {
      conversacion: accion === "asignar" ? await asignarConversacion(a, id, responsable!)
        : accion === "cerrar" ? await cerrarEspera(a, id)
        : await pausarConversacion(a, id, accion === "pausar"),
    },
  }));
});
