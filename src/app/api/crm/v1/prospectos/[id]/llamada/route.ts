import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe, texto } from "@/lib/crm/http";
import { esMotivo, esResultado, MOTIVOS, responderLlamada, RESULTADOS } from "@/lib/crm/prospeccion/llamadas";

/** Qué pasó al llamar a una empresa asignada. `interesado` crea el contacto y la oportunidad. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  const { resultado } = b;
  const motivo = b.motivo || null;
  if (!esResultado(resultado)) throw new ErrorCrm(400, "campo_invalido", `resultado: ${Object.keys(RESULTADOS).join(", ")}.`, "resultado");
  if (motivo !== null && !esMotivo(motivo)) throw new ErrorCrm(400, "campo_invalido", `motivo: ${Object.keys(MOTIVOS).join(", ")}.`, "motivo");
  const nota = texto(b, "nota", { max: 500 });
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { prospecto: await responderLlamada(a, id, { resultado, motivo, nota }) } }));
});
