import { sql } from "@/lib/db";

/**
 * La bandeja (spec-ventas-agentico.md §4): quién atiende cada conversación y si el
 * asistente calla en ella. Los mensajes no se copian: siguen en `crm_mensajes`
 * (correo y WhatsApp) y en las tablas de /social (Instagram).
 */
export async function bandeja() {
  await sql`CREATE TABLE IF NOT EXISTS crm_conversaciones (
    id SERIAL PRIMARY KEY,
    canal TEXT NOT NULL CHECK (canal IN ('instagram', 'whatsapp', 'correo')),
    clave TEXT NOT NULL,
    persona_id INT REFERENCES crm_personas(id),
    responsable_id INT REFERENCES crm_usuarios(id),
    pausado_at TIMESTAMPTZ,
    pausa_motivo TEXT,
    atendido_hasta BIGINT,
    resuelta_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (canal, clave)
  )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_conversaciones_persona ON crm_conversaciones (persona_id)`;
  await sql`CREATE TABLE IF NOT EXISTS crm_canales (canal TEXT PRIMARY KEY, agente_pausado_at TIMESTAMPTZ)`;
  // Los estados de WhatsApp llegan en desorden: con fechas aparte da igual cuál llegue primero.
  await sql`ALTER TABLE crm_mensajes ADD COLUMN IF NOT EXISTS entregado_at TIMESTAMPTZ`;
  await sql`ALTER TABLE crm_mensajes ADD COLUMN IF NOT EXISTS leido_at TIMESTAMPTZ`;
}
