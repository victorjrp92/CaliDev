import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { crearPlan, recordarMetas } from "@/lib/crm/metas";

export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "tareas:escribir");
  const id = idDe((await ctx.params).id);
  const { pasos } = await cuerpo(request);
  if (!Array.isArray(pasos) || pasos.some((p) => typeof p?.titulo !== "string" || typeof p?.vence !== "string")) {
    throw new ErrorCrm(400, "campo_invalido", "pasos: una lista de {titulo, vence}.", "pasos");
  }
  return idempotente(a, request, async () => {
    const tareas = await crearPlan(a, id, pasos);
    await recordarMetas(a);
    return { estado: 201, cuerpo: { tareas } };
  });
});
