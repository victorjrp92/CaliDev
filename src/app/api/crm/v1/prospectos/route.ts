import { ErrorCrm } from "@/lib/crm/actor";
import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { esVista, listarProspectos, VISTAS } from "@/lib/crm/prospeccion/prospectos";

/** `?estado=llamar|listo|contactado|respondio|descartado` (por defecto, listo) y `?producto=`. */
export const GET = api(async (request) => {
  const a = await requerir(request, "ventas:leer");
  const q = consulta(request);
  const estado = q.texto("estado") ?? "listo";
  if (!esVista(estado)) throw new ErrorCrm(400, "campo_invalido", `estado: ${Object.keys(VISTAS).join(", ")}.`, "estado");
  return ok({ prospectos: await listarProspectos(a, estado, { producto: q.texto("producto") }) });
});
