import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { enviarBorrador } from "@/lib/crm/borradores";
import { idDe } from "@/lib/crm/http";

type P = { id: string };

/** Envía el borrador con el remitente de quien hace clic; el texto se puede retocar. */
export const POST = api<P>(async (request, ctx) => {
  const a = await requerir(request, "mensajes:enviar");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: await enviarBorrador(a, id, { asunto: b.asunto, cuerpo: b.cuerpo }) }));
});
