import { prospectar } from "@/lib/crm/agentes/prospeccion";
import { api, idempotente, requerir } from "@/lib/crm/guardia";

/** Corre ahora el agente de prospección (hasta un minuto). Deja correos escritos; no envía ninguno. */
export const maxDuration = 60;
export const POST = api(async (request) => {
  const a = await requerir(request, "ventas:escribir");
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { corrida: await prospectar() } }));
});
