import { sql } from "@/lib/db";

/** Copia al historial de la persona lo que se le escribió y lo que contestó, para que quien venda lo lea en la ficha. Se puede repetir. */
export async function guardarConversacion(prospectoId: number): Promise<void> {
  await sql`
    INSERT INTO crm_mensajes (canal, sentido, persona_id, oportunidad_id, autor_id, hilo, de, para, asunto, cuerpo, estado, proveedor_id, created_at)
    SELECT 'correo', 'saliente', p.persona_id, p.oportunidad_id, p.contactado_por, f.hilo, f.de, f.para, f.asunto, f.cuerpo, 'enviado', f.mensaje_id, f.created_at
    FROM crm_correos_frios f JOIN crm_prospectos p ON p.id = f.prospecto_id
    WHERE p.id = ${prospectoId} AND p.persona_id IS NOT NULL AND f.mensaje_id IS NOT NULL
    UNION ALL
    SELECT 'correo', 'entrante', p.persona_id, p.oportunidad_id, NULL, r.hilo, r.de, NULL, r.asunto, r.texto, 'recibido', r.mensaje_id, r.recibido_at
    FROM crm_correo_respuestas r JOIN crm_prospectos p ON p.id = r.prospecto_id
    WHERE p.id = ${prospectoId} AND p.persona_id IS NOT NULL AND r.texto <> '' AND (r.clase IS NULL OR r.clase NOT IN ('automatica', 'rebote'))
    ON CONFLICT (canal, proveedor_id) WHERE proveedor_id IS NOT NULL DO NOTHING`;
}
