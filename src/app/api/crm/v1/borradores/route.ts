import { api, requerir } from "@/lib/crm/guardia";
import { listarBorradores } from "@/lib/crm/borradores";
import { consulta, ok } from "@/lib/crm/http";

/** Borradores pendientes del agente de seguimiento. `?mias=1`: de mis oportunidades o de nadie. */
export const GET = api(async (request) => {
  const a = await requerir(request, "ventas:leer");
  const q = consulta(request);
  return ok({ borradores: await listarBorradores(a, { deONadie: q.si("mias") ? a.usuario.id : null }) });
});
