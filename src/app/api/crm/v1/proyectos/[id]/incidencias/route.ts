import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { crearIncidencia } from "@/lib/crm/proyectos";

/** Incidencia, soporte o deploy de un proyecto. Un deploy nace resuelto. */
export const POST = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "proyectos:escribir");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({
    estado: 201,
    cuerpo: { incidencia: await crearIncidencia(a, id, { tipo: b.tipo, titulo: b.titulo, detalle: b.detalle, severidad: b.severidad, asignadaA: b.asignada_a }) },
  }));
});
