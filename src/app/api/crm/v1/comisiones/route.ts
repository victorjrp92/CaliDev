import { listarComisiones } from "@/lib/crm/comisiones";
import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";

/** Con finanzas:leer, todas; con solo finanzas:propias (el vendedor), las suyas. */
export const GET = api(async (request) => {
  const a = await requerir(request, "finanzas:propias");
  const q = consulta(request);
  return ok({ comisiones: await listarComisiones(a, { vendedorId: q.entero("vendedor_id"), estado: q.texto("estado") }) });
});
