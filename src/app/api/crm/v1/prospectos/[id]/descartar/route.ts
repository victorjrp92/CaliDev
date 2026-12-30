import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe, texto } from "@/lib/crm/http";
import { descartarProspecto } from "@/lib/crm/prospeccion/prospectos";

/** No encaja o pidió que no le escriban. No vuelve a salir en las búsquedas. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const id = idDe((await ctx.params).id);
  const motivo = texto(await cuerpo(request), "motivo", { max: 300 }) ?? null;
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { prospecto: await descartarProspecto(a, id, motivo) } }));
});
