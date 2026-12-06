import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { listarArranques } from "@/lib/crm/proyectos";

export const GET = api(async (request) => {
  const a = await requerir(request, "proyectos:leer");
  return ok({ arranques: await listarArranques(a, { sueltos: consulta(request).si("sueltos") }) });
});
