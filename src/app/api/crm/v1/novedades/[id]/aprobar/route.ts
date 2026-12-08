import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { aprobarNovedad } from "@/lib/crm/novedades";

type P = { id: string };

export const POST = api<P>(async (request, ctx) => {
  const a = await requerir(request, "flujos:aprobar");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { novedad: await aprobarNovedad(a, id) } }));
});
