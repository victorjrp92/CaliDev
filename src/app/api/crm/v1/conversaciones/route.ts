import { ErrorCrm } from "@/lib/crm/actor";
import { CANALES, listarConversaciones } from "@/lib/crm/bandeja/conversaciones";
import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";

export const GET = api(async (request) => {
  const a = await requerir(request, "contactos:leer");
  const q = consulta(request);
  const pedido = q.texto("canal");
  const canal = CANALES.find((c) => c === pedido);
  if (pedido && !canal) throw new ErrorCrm(400, "campo_invalido", `canal: ${CANALES.join(", ")}.`, "canal");
  return ok({ conversaciones: await listarConversaciones(a, { canal, personaId: q.entero("persona_id") ?? undefined, esperan: q.si("esperan") }) });
});
