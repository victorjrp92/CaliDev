import { api, requerir } from "@/lib/crm/guardia";
import { listarFlujos } from "@/lib/crm/flujos";
import { ok } from "@/lib/crm/http";

/** Los cuatro flujos de los agentes con su texto, versión y si la actual está aprobada. */
export const GET = api(async (request) => {
  const a = await requerir(request, "contactos:leer");
  return ok({ flujos: await listarFlujos(a) });
});
