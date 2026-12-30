import { revalidateTag } from "next/cache";
import { ETIQUETA_ARTICULOS } from "@/lib/blog";
import { retirarArticulo } from "@/lib/crm/blog/articulos";
import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";

/** Quita un artículo de la web y lo deja otra vez en borrador. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "flujos:aprobar");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => {
    const articulo = await retirarArticulo(a, id);
    // La web guarda la lista de artículos: sin esto tardaría hasta una hora en enterarse.
    revalidateTag(ETIQUETA_ARTICULOS, { expire: 0 });
    return { estado: 200, cuerpo: { articulo } };
  });
});
