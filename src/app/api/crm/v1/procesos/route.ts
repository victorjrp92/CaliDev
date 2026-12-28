import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { mapaProcesos } from "@/lib/crm/mapa";

/** El mapa de procesos. Ventas y Clientes salen solo si el actor puede leerlos. */
export const GET = api(async (request) => {
  const a = await requerir(request, "tareas:leer");
  return ok({ procesos: await mapaProcesos(a, { soloDe: consulta(request).si("mia") ? a.usuario.id : null }) });
});
