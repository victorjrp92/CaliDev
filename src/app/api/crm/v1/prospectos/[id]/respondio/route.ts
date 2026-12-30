import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { prospectoRespondio } from "@/lib/crm/prospeccion/prospectos";

/** Contestó: crea el contacto y la oportunidad con su próximo paso. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { prospecto: await prospectoRespondio(a, id) } }));
});
