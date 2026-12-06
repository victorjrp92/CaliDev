import { api, cuerpo, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";
import { reportarUso } from "@/lib/crm/uso";

/**
 * La instalación de un cliente reporta su uso de un día:
 *   POST /api/crm/v1/proyectos/:id/uso  { "dia": "2026-12-06", "sesiones": 12, "usuarios": 4, "registros": 30 }
 * con una clave de agente cuyo único alcance es `uso:reportar`. Repetir el día lo corrige.
 */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "uso:reportar");
  const id = idDe((await ctx.params).id);
  return ok({ uso: await reportarUso(a, id, await cuerpo(request)) });
});
