import { api, cuerpo, requerir } from "@/lib/crm/guardia";
import { idDe, ok, textoReq } from "@/lib/crm/http";
import { editarProspecto } from "@/lib/crm/prospeccion/prospectos";

/** Corrige el correo antes de enviarlo. */
export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const b = await cuerpo(request);
  return ok({ prospecto: await editarProspecto(a, idDe((await ctx.params).id), { asunto: textoReq(b, "asunto", 120), cuerpo: textoReq(b, "cuerpo", 4000) }) });
});
