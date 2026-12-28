import { acuerdoPorId, cancelarAcuerdo, revisarAcuerdos } from "@/lib/crm/acuerdos";
import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";

export const GET = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "finanzas:leer");
  await revisarAcuerdos();
  return ok({ acuerdo: await acuerdoPorId(a, idDe((await ctx.params).id)) });
});

export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "cobros:crear");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  if (b.accion !== "cancelar") throw new ErrorCrm(400, "campo_invalido", "accion: cancelar.", "accion");
  return ok({ acuerdo: await cancelarAcuerdo(a, id, b.motivo) });
});
