import { listarAcuerdos, proponerAcuerdo, revisarAcuerdos } from "@/lib/crm/acuerdos";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";

export const GET = api(async (request) => {
  const a = await requerir(request, "finanzas:leer");
  const q = consulta(request);
  await revisarAcuerdos();
  return ok({ acuerdos: await listarAcuerdos(a, { empresaId: q.entero("empresa_id"), estado: q.texto("estado") }) });
});

export const POST = api(async (request) => {
  const a = await requerir(request, "cobros:crear");
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: await proponerAcuerdo(a, b) }));
});
