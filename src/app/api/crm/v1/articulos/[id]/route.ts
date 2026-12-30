import { articuloPorId, editarArticulo } from "@/lib/crm/blog/articulos";
import { api, cuerpo, requerir } from "@/lib/crm/guardia";
import { idDe, ok, textoReq } from "@/lib/crm/http";

/** Un artículo con su texto completo. */
export const GET = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:leer");
  return ok({ articulo: await articuloPorId(a, idDe((await ctx.params).id)) });
});

/** Corrige un borrador. Lo publicado se retira primero. */
export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const b = await cuerpo(request);
  return ok({
    articulo: await editarArticulo(a, idDe((await ctx.params).id), { titulo: textoReq(b, "titulo", 120), descripcion: textoReq(b, "descripcion", 200), cuerpo: textoReq(b, "cuerpo", 20_000) }),
  });
});
