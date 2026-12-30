import { ErrorCrm } from "@/lib/crm/actor";
import { contarArticulos, esVista, listarArticulos, VISTAS } from "@/lib/crm/blog/articulos";
import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";

/** Artículos del blog que escribió el agente, por estado. */
export const GET = api(async (request) => {
  const a = await requerir(request, "ventas:leer");
  const estado = consulta(request).texto("estado") ?? "borrador";
  if (!esVista(estado)) throw new ErrorCrm(400, "campo_invalido", `«estado» es uno de: ${Object.keys(VISTAS).join(", ")}.`, "estado");
  return ok({ articulos: await listarArticulos(a, estado), cuentas: await contarArticulos(a) });
});
