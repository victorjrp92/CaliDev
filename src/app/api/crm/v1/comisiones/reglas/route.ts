import { crearRegla, listarReglas } from "@/lib/crm/comisiones";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { ok } from "@/lib/crm/http";

/** El dueño ve todas; el vendedor, la general y las suyas. */
export const GET = api(async (request) => {
  const a = await requerir(request, "finanzas:propias");
  return ok({ reglas: await listarReglas(a) });
});

/** Las reglas no se editan: se crea una nueva con su fecha de vigencia. Las comisiones ya pactadas no cambian. */
export const POST = api(async (request) => {
  const a = await requerir(request, "comisiones:configurar");
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: { regla: await crearRegla(a, b) } }));
});
