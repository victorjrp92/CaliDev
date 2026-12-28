import { ErrorCrm } from "@/lib/crm/actor";
import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { entero, idDe, texto, textoReq } from "@/lib/crm/http";
import { cerrarTarea, editarTarea, moverTarea, posponerAviso, tomarTarea } from "@/lib/crm/tareas";

const ACCIONES = ["tomar", "hecha", "cancelada", "mover", "editar", "posponer"];

/** `accion`: tomar (me la asigno), hecha, cancelada, mover (con `etapa`), editar (los campos que vengan) o posponer (el aviso de que está quieta, 3 días). */
export const PATCH = api<{ id: string }>(async (request, ctx) => {
  const a = await requerir(request, "tareas:escribir");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  const accion = textoReq(b, "accion", 20);
  if (!ACCIONES.includes(accion)) throw new ErrorCrm(400, "campo_invalido", `accion: ${ACCIONES.join(", ")}.`, "accion");
  const hacer = () => {
    if (accion === "tomar") return tomarTarea(a, id);
    if (accion === "posponer") return posponerAviso(a, id);
    if (accion === "mover") return moverTarea(a, id, textoReq(b, "etapa", 40));
    if (accion === "editar") {
      return editarTarea(a, id, {
        titulo: b.titulo === undefined ? undefined : textoReq(b, "titulo", 300),
        detalle: texto(b, "detalle", { max: 5000 }),
        asignadaA: entero(b, "asignada_a"),
        venceAt: texto(b, "vence_at"),
        metaId: entero(b, "meta_id"),
      });
    }
    return cerrarTarea(a, id, accion as "hecha" | "cancelada");
  };
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { tarea: await hacer() } }));
});
