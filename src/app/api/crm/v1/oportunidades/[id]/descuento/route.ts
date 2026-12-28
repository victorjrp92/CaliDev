import { aplicarDescuento } from "@/lib/crm/descuentos";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";

type P = { id: string };

/** Precio de lista del arranque menos un descuento con motivo. Hasta el tope, directo; por encima, a Aprobaciones (202). */
export const POST = api<P>(async (request, ctx) => {
  const a = await requerir(request, "descuento:aplicar");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => {
    const r = await aplicarDescuento(a, id, { pct: b.pct, motivo: b.motivo, detalle: b.detalle });
    return { estado: r.estado === "aplicado" ? 200 : 202, cuerpo: r };
  });
});
