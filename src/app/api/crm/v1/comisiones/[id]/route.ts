import { ErrorCrm } from "@/lib/crm/actor";
import { anularComision, comisionPorId, pagarComision } from "@/lib/crm/comisiones";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";

type P = { id: string };

export const GET = api<P>(async (request, ctx) => {
  const a = await requerir(request, "finanzas:propias");
  return ok({ comision: await comisionPorId(a, idDe((await ctx.params).id)) });
});

/** Pagar (nace el gasto «Comisiones de venta») o anular. Solo el dueño. */
export const PATCH = api<P>(async (request, ctx) => {
  const a = await requerir(request, "comisiones:configurar");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => {
    if (b.accion === "pagar") return { estado: 200, cuerpo: { comision: await pagarComision(a, id, { fecha: b.fecha, metodo: b.metodo }) } };
    if (b.accion === "anular") return { estado: 200, cuerpo: { comision: await anularComision(a, id, b.motivo) } };
    throw new ErrorCrm(400, "campo_invalido", "accion: pagar o anular.", "accion");
  });
});
