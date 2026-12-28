import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { ErrorCrm } from "@/lib/crm/actor";
import { consulta, entero, ok } from "@/lib/crm/http";
import { crearMeta, mesActual, metasDelMes, recordarMetas, repetirMeta } from "@/lib/crm/metas";
import { camposMeta } from "./campos";

export const GET = api(async (request) => {
  const a = await requerir(request, "tareas:leer");
  const mes = consulta(request).texto("mes") ?? mesActual();
  return ok({ mes, metas: await metasDelMes(a, mes) });
});

export const POST = api(async (request) => {
  const a = await requerir(request, "metas:escribir");
  const b = await cuerpo(request);
  const d = camposMeta(b);
  const repetir = entero(b, "repetir") ?? 0;
  if (repetir < 0 || repetir > 11) throw new ErrorCrm(400, "campo_invalido", "repetir: entre 0 y 11 meses más.", "repetir");
  return idempotente(a, request, async () => {
    const meta = await crearMeta(a, d);
    const repetidas = await repetirMeta(a, meta.id, repetir);
    await recordarMetas(a);
    return { estado: 201, cuerpo: { meta, repetidas } };
  });
});
