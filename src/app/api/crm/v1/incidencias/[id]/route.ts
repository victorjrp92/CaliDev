import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";
import { cambiarIncidencia } from "@/lib/crm/proyectos";

/** Resolver (pide `resolucion`), reabrir, asignar o cambiar severidad. */
export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "proyectos:escribir");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({
    estado: 200,
    cuerpo: { incidencia: await cambiarIncidencia(a, id, { estado: b.estado, resolucion: b.resolucion, severidad: b.severidad, asignadaA: b.asignada_a }) },
  }));
});
