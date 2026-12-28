import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { ok } from "@/lib/crm/http";
import { crearNovedad, listarNovedades } from "@/lib/crm/novedades";

export const GET = api(async (request) => {
  const a = await requerir(request, "contactos:leer");
  return ok({ novedades: await listarNovedades(a) });
});

/** Queda en borrador hasta que Victor la apruebe. */
export const POST = api(async (request) => {
  const a = await requerir(request, "novedades:escribir");
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: { novedad: await crearNovedad(a, { titulo: b.titulo, cuerpo: b.cuerpo, productoId: b.producto_id }) } }));
});
