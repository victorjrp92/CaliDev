import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { marcarNovedades } from "@/lib/crm/novedades";
import { personaPorId } from "@/lib/crm/personas";

type P = { id: string };

/** «Quiere recibir novedades y artículos» (lo dijo por teléfono, en una reunión…). Sin esto el blog no le llega. */
export const POST = api<P>(async (request, ctx) => {
  const a = await requerir(request, "contactos:escribir");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => {
    await marcarNovedades(a, id, b.acepta, "marcado en el CRM");
    const p = await personaPorId(id);
    if (!p) throw new ErrorCrm(404, "no_existe", `No hay persona ${id}.`);
    return { estado: 200, cuerpo: { persona: p } };
  });
});
