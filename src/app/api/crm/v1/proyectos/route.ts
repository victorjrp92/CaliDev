import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { crearProyecto, listarProyectos } from "@/lib/crm/proyectos";

export const GET = api(async (request) => {
  const a = await requerir(request, "proyectos:leer");
  const q = consulta(request);
  return ok({
    proyectos: await listarProyectos(a, { estado: q.texto("estado"), responsableId: q.entero("responsable_id"), empresaId: q.entero("empresa_id") }),
  });
});

/** A mano, para clientes de antes del CRM: `arranque_id` enlaza uno existente y `plantilla` crea uno nuevo. */
export const POST = api(async (request) => {
  const a = await requerir(request, "proyectos:escribir");
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({
    estado: 201,
    cuerpo: {
      proyecto: await crearProyecto(a, {
        nombre: b.nombre, empresaId: b.empresa_id, personaId: b.persona_id, oportunidadId: b.oportunidad_id, productoId: b.producto_id,
        responsableId: b.responsable_id, arranqueId: b.arranque_id, plantilla: b.plantilla, instanciaUrl: b.instancia_url, notas: b.notas,
      }),
    },
  }));
});
