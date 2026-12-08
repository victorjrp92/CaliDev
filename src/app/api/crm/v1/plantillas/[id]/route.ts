import { api, cuerpo, idempotente, requerir } from "@/lib/crm/guardia";
import { idDe } from "@/lib/crm/http";
import { editarPlantilla } from "@/lib/crm/mensajes";

type P = { id: string };

export const PATCH = api<P>(async (request, ctx) => {
  const a = await requerir(request, "plantillas:editar");
  const id = idDe((await ctx.params).id);
  const b = await cuerpo(request);
  return idempotente(a, request, async () => ({ estado: 200, cuerpo: { plantilla: await editarPlantilla(a, id, b) } }));
});
