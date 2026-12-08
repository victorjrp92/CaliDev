import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { editarFlujo } from "@/lib/crm/flujos";

type P = { tipo: string };

/** Editar asunto, cuerpo o días deja el flujo sin aprobar; `activo` lo enciende o lo apaga. */
export const PATCH = api<P>(async (request, ctx) => {
  const a = await requerir(request, "flujos:editar");
  const { tipo } = await ctx.params;
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { flujo: await editarFlujo(a, tipo, b) } }));
});
