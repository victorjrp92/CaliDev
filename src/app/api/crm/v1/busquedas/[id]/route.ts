import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, requerir } from "@/lib/crm/guardia";
import { booleano, idDe, ok } from "@/lib/crm/http";
import { activarBusqueda } from "@/lib/crm/prospeccion/prospectos";

export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const activa = booleano(await cuerpo(request), "activa");
  if (activa === undefined) throw new ErrorCrm(400, "campo_requerido", "Falta activa.", "activa");
  await activarBusqueda(a, idDe((await ctx.params).id), activa);
  return ok({ ok: true });
});
