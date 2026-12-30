import { responder } from "@/lib/crm/bandeja/acciones";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe, textoReq } from "@/lib/crm/http";

/** Responder por el canal de la conversación. Fuera de la ventana de 24 h o con baja, 409. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "mensajes:enviar");
  const id = idDe((await ctx.params).id);
  const texto = textoReq(await cuerpo(request), "texto");
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: { conversacion: await responder(a, id, texto) } }));
});
