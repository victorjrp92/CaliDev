import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { aprobarFlujo } from "@/lib/crm/flujos";

type P = { tipo: string };

/** Solo el dueño. Se manda la versión leída: si cambió, 409. */
export const POST = api<P>(async (request, ctx) => {
  const a = await requerir(request, "flujos:aprobar");
  const { tipo } = await ctx.params;
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { flujo: await aprobarFlujo(a, tipo, b.version) } }));
});
