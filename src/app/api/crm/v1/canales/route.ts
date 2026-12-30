import { ErrorCrm } from "@/lib/crm/actor";
import { estadoCanales, pausarCanal } from "@/lib/crm/bandeja/acciones";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { booleano, ok, textoReq } from "@/lib/crm/http";

export const GET = api(async (request) => {
  await requerir(request, "contactos:leer");
  return ok({ canales: await estadoCanales() });
});

/** Encender o apagar el agente de un canal entero. */
export const PATCH = api(async (request) => {
  const a = await requerir(request, "flujos:editar");
  const b = await cuerpo(request);
  const canal = textoReq(b, "canal", 20);
  const activo = booleano(b, "activo");
  if (activo === undefined) throw new ErrorCrm(400, "campo_requerido", "Falta activo.", "activo");
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { canales: await pausarCanal(a, canal, !activo) } }));
});
