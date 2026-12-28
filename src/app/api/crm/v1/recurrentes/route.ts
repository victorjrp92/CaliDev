import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { ok } from "@/lib/crm/http";
import { crearRecurrente, listarRecurrentes } from "@/lib/crm/recurrentes";

export const GET = api(async (request) => {
  const a = await requerir(request, "finanzas:leer");
  return ok({ recurrentes: await listarRecurrentes(a) });
});

export const POST = api(async (request) => {
  const a = await requerir(request, "finanzas:escribir");
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: await crearRecurrente(a, b) }));
});
