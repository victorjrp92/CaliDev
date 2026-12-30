import { revalidateTag } from "next/cache";
import { ETIQUETA_ARTICULOS } from "@/lib/blog";
import { publicarArticulo } from "@/lib/crm/blog/articulos";
import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";

/** Publica un borrador en calidev.dev/es/blog. Solo personas: ningún agente tiene este permiso. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "flujos:aprobar");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => {
    const articulo = await publicarArticulo(a, id);
    // La web guarda la lista de artículos: sin esto tardaría hasta una hora en enterarse.
    revalidateTag(ETIQUETA_ARTICULOS, { expire: 0 });
    return { estado: 200, cuerpo: { articulo } };
  });
});
