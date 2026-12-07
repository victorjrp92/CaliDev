import { api, cuerpo, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";
import { editarRecurrente, recurrentePorId } from "@/lib/crm/recurrentes";

export const GET = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "finanzas:leer");
  return ok({ recurrente: await recurrentePorId(a, idDe((await ctx.params).id)) });
});

export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "finanzas:escribir");
  const id = idDe((await ctx.params).id);
  return ok({ recurrente: await editarRecurrente(a, id, await cuerpo(request)) });
});
