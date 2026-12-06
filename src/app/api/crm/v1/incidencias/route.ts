import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { listarIncidencias } from "@/lib/crm/proyectos";

export const GET = api(async (request) => {
  const a = await requerir(request, "proyectos:leer");
  const q = consulta(request);
  return ok({ incidencias: await listarIncidencias(a, { estado: q.texto("estado"), proyectoId: q.entero("proyecto_id") }) });
});
