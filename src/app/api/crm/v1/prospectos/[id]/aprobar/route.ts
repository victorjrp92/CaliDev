import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { aprobarCorreo } from "@/lib/crm/prospeccion/prospectos";

export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "aprobaciones:decidir");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { prospecto: await aprobarCorreo(a, id) } }));
});
