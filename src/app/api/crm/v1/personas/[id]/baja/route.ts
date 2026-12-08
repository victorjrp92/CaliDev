import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { marcarBaja, quitarBaja, type TipoBaja } from "@/lib/crm/mensajes";
import { personaPorId } from "@/lib/crm/personas";

type P = { id: string };

/** Marcar la baja de una persona (la pidió por teléfono, por WhatsApp…). Quitarla: solo el dueño, con motivo. */
export const POST = api<P>(async (request, ctx) => {
  const a = await requerir(request, "contactos:escribir");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => {
    const tipo = String(b.tipo ?? "") as TipoBaja;
    if (b.quitar === true) await quitarBaja(a, id, tipo, b.motivo);
    else await marcarBaja(a, id, tipo, typeof b.motivo === "string" && b.motivo.trim() ? `marcada en el CRM: ${b.motivo.trim()}` : "marcada en el CRM");
    const p = await personaPorId(id);
    if (!p) throw new ErrorCrm(404, "no_existe", `No hay persona ${id}.`);
    return { estado: 200, cuerpo: { persona: p } };
  });
});
