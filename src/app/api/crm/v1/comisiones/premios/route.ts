import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { avanceDe, listarPremios, pagarPremios } from "@/lib/crm/premios";

/** Premios de las mensualidades y avance hacia la meta. El vendedor ve los suyos; quien lee finanzas elige vendedor. */
export const GET = api(async (request) => {
  const a = await requerir(request, "finanzas:propias");
  const vendedor = consulta(request).entero("vendedor_id") ?? a.usuario.id;
  return ok({ avance: await avanceDe(a, vendedor), premios: await listarPremios(a) });
});

/** Paga todos los premios pendientes de un vendedor en un solo gasto. Solo el dueño. */
export const POST = api(async (request) => {
  const a = await requerir(request, "comisiones:configurar");
  const b = await cuerpo(request);
  if (!Number.isInteger(b.vendedor_id)) throw new ErrorCrm(400, "campo_requerido", "vendedor_id: a quién se le paga.", "vendedor_id");
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: { pago: await pagarPremios(a, b.vendedor_id as number, { fecha: b.fecha, metodo: b.metodo }) } }));
});
