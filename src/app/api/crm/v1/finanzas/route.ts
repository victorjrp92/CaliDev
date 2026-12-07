import { resumen } from "@/lib/crm/finanzas";
import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { ponerAlDia } from "@/lib/crm/recurrentes";

export const GET = api(async (request) => {
  const a = await requerir(request, "finanzas:leer");
  await ponerAlDia();
  return ok({ resumen: await resumen(a, { mes: consulta(request).texto("mes") }) });
});
