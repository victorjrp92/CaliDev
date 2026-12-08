import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { crearPlantilla, listarPlantillas } from "@/lib/crm/mensajes";

export const GET = api(async (request) => {
  const a = await requerir(request, "contactos:leer");
  const q = consulta(request);
  return ok({ plantillas: await listarPlantillas(a, { canal: q.texto("canal"), todas: q.si("todas") }) });
});

export const POST = api(async (request) => {
  const a = await requerir(request, "plantillas:editar");
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: { plantilla: await crearPlantilla(a, b) } }));
});
