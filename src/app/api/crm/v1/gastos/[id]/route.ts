import { borrarGasto, editarGasto } from "@/lib/crm/gastos";
import { api, cuerpo, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";

export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "finanzas:escribir");
  const id = idDe((await ctx.params).id);
  return ok({ gasto: await editarGasto(a, id, await cuerpo(request)) });
});

/** Un gasto suelto se borra; uno de un fijo o una suscripción queda omitido ese mes. */
export const DELETE = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "finanzas:escribir");
  const id = idDe((await ctx.params).id);
  const r = await borrarGasto(a, id);
  return ok(r === "borrado" ? { borrado: id } : { omitido: id });
});
