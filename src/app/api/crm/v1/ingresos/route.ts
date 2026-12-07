import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { crearIngreso, listarIngresos } from "@/lib/crm/ingresos";

export const GET = api(async (request) => {
  const a = await requerir(request, "finanzas:leer");
  const q = consulta(request);
  return ok({ ingresos: await listarIngresos(a, { desde: q.texto("desde"), hasta: q.texto("hasta") }) });
});

export const POST = api(async (request) => {
  const a = await requerir(request, "finanzas:escribir");
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: { ingreso: await crearIngreso(a, b) } }));
});
