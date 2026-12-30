import { redactarBlog } from "@/lib/crm/agentes/redactor";
import { api, idempotente, requerir } from "@/lib/crm/guardia";

/** Corre ahora el agente redactor (uno a tres minutos). Deja un borrador; no publica nada. */
export const maxDuration = 300;
export const POST = api(async (request) => {
  const a = await requerir(request, "ventas:escribir");
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { corrida: await redactarBlog() } }));
});
