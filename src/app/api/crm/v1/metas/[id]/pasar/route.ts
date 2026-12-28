import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { pasarPendientes } from "@/lib/crm/metas";

export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "metas:escribir");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: await pasarPendientes(a, id) }));
});
