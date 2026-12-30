import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { booleano } from "@/lib/crm/http";
import { estadoCorreo, pausarCorreo } from "@/lib/crm/prospeccion/envio";

/** Detener o reanudar el correo que sale solo. */
export const POST = api(async (request) => {
  const a = await requerir(request, "aprobaciones:decidir");
  const pausar = booleano(await cuerpo(request), "pausar");
  if (pausar === undefined) throw new ErrorCrm(400, "campo_requerido", "Falta pausar: true o false.", "pausar");
  return idempotente(a, request, async () => {
    await pausarCorreo(a, pausar);
    return { estado: 200, cuerpo: { correo: await estadoCorreo(a) } };
  });
});
