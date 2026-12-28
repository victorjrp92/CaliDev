import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { textoReq } from "@/lib/crm/http";
import { copiarMetas, recordarMetas } from "@/lib/crm/metas";

export const POST = api(async (request) => {
  const a = await requerir(request, "metas:escribir");
  const b = await cuerpo(request);
  const d = { mes: textoReq(b, "mes"), desde: textoReq(b, "desde") };
  return idempotente(a, request, async () => {
    const metas = await copiarMetas(a, d);
    await recordarMetas(a);
    return { estado: 201, cuerpo: { metas } };
  });
});
