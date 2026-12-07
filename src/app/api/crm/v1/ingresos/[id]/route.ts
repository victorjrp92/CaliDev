import { api, cuerpo, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";
import { borrarIngreso, editarIngreso } from "@/lib/crm/ingresos";

export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "finanzas:escribir");
  const id = idDe((await ctx.params).id);
  return ok({ ingreso: await editarIngreso(a, id, await cuerpo(request)) });
});

export const DELETE = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "finanzas:escribir");
  const id = idDe((await ctx.params).id);
  await borrarIngreso(a, id);
  return ok({ borrado: id });
});
