import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe, ok } from "@/lib/crm/http";
import { editarProyecto, listarIncidencias, proyectoPorId } from "@/lib/crm/proyectos";

export const GET = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "proyectos:leer");
  const id = idDe((await ctx.params).id);
  return ok({ proyecto: await proyectoPorId(a, id), incidencias: await listarIncidencias(a, { estado: "todas", proyectoId: id }) });
});

export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "proyectos:escribir");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { proyecto: await editarProyecto(a, id, b) } }));
});
