import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { marcarEnviado } from "@/lib/crm/prospeccion/prospectos";

/** Una persona ya lo envió desde su buzón: el primer correo o el segundo. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { prospecto: await marcarEnviado(a, id) } }));
});
