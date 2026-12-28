import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";
import { archivarMeta, editarMeta, recordarMetas } from "@/lib/crm/metas";
import { camposMeta } from "../campos";

export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "metas:escribir");
  const id = idDe((await ctx.params).id);
  const d = camposMeta(await cuerpo(request));
  return idempotente(a, request, async () => {
    const meta = await editarMeta(a, id, d);
    await recordarMetas(a);
    return { estado: 200, cuerpo: { meta } };
  });
});

export const DELETE = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "metas:escribir");
  await archivarMeta(a, idDe((await ctx.params).id));
  return ok({ ok: true });
});
