import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { ok, textoReq } from "@/lib/crm/http";
import { crearBusqueda, listarBusquedas } from "@/lib/crm/prospeccion/prospectos";

export const GET = api(async (request) => {
  const a = await requerir(request, "ventas:leer");
  return ok({ busquedas: await listarBusquedas(a) });
});

export const POST = api(async (request) => {
  const a = await requerir(request, "ventas:escribir");
  const b = await cuerpo(request);
  const d = { producto: textoReq(b, "producto", 40), que: textoReq(b, "que", 80), ciudad: textoReq(b, "ciudad", 60) };
  return idempotente(a, request, async () => ({ estado: 201, cuerpo: { busqueda: await crearBusqueda(a, d) } }));
});
