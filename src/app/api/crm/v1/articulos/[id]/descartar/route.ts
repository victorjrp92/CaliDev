import { descartarArticulo } from "@/lib/crm/blog/articulos";
import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";

/** Descarta un tema o un borrador; el agente no lo vuelve a proponer. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { articulo: await descartarArticulo(a, id) } }));
});
