import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { type Flujo, puedeEnviarSolo } from "./flujos";
import { conVariables } from "./flujos-textos";
import { despacharCorreo } from "./mensajes";

/**
 * El único camino por el que un agente escribe solo (ola 4 del 8-dic-2026).
 * Antes de enviar comprueba, en este orden:
 *
 * 1. El flujo está activo y Victor aprobó su versión actual.
 * 2. La persona tiene correo y no pidió la baja del tipo del flujo; el blog,
 *    además, solo a quien marcó «quiero recibir novedades».
 * 3. Tope: ningún correo saliente a esa persona en los últimos 7 días, de
 *    nadie (humanos y agentes), ni otro envío de flujo reservado en ese plazo.
 * 4. No se repite: (flujo, persona, clave) es único.
 *
 * 3 y 4 son una sola sentencia: la reserva entra solo si se cumplen, y se
 * borra si Resend falla. El cron es el único que llama aquí y corre los
 * flujos uno detrás de otro, así que dos reservas no compiten por la misma persona.
 */
export const TOPE_DIAS = 7;

export type ResultadoEnvio = "enviado" | "tope" | "repetido" | "con_baja" | "sin_correo" | "sin_consentimiento" | "sin_cupo" | "fallo";

/** Cuántos correos puede mandar una corrida y cuánto esperar entre uno y otro (Resend admite 2 por segundo). */
export type Cupo = { restantes: number; espacioMs: number };
export const cupoDelDia = (): Cupo => ({ restantes: 40, espacioMs: 600 });

const esCorreo = (v: string | null) => !!v && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v.trim());

export type EnvioFlujo = {
  personaId: number;
  /** Qué es lo que no se repite: `n12` (novedad 12), `b:slug`, `c34:2026-12-08`. */
  clave: string;
  /** Agrupa los envíos de una misma cosa (p. ej. `p34` = proyecto 34) para medir cada cuánto. */
  serie?: string | null;
  oportunidadId?: number | null;
  variables?: Record<string, string | null | undefined>;
};

export async function enviarPorFlujo(actor: Actor, f: Flujo, d: EnvioFlujo, cupo: Cupo): Promise<{ resultado: ResultadoEnvio; mensaje_id?: number }> {
  if (!puedeEnviarSolo(f)) throw new ErrorCrm(409, "flujo_sin_aprobar", `El flujo ${f.info.nombre} no está activo o su versión actual no está aprobada.`);
  if (cupo.restantes <= 0) return { resultado: "sin_cupo" };
  const p = (await sql<{ correo: string | null; baja_comercial_at: string | null; baja_servicio_at: string | null; acepta_novedades_at: string | null }>`
    SELECT correo, baja_comercial_at, baja_servicio_at, acepta_novedades_at FROM crm_personas WHERE id = ${d.personaId} AND fusionada_en IS NULL`).rows[0];
  if (!p || !esCorreo(p.correo)) return { resultado: "sin_correo" };
  if (f.info.categoria === "comercial" ? p.baja_comercial_at : p.baja_servicio_at) return { resultado: "con_baja" };
  if (f.tipo === "blog" && !p.acepta_novedades_at) return { resultado: "sin_consentimiento" };

  const reserva = await sql<{ id: number }>`
    INSERT INTO crm_flujo_envios (flujo, persona_id, clave, serie)
    SELECT ${f.tipo}, ${d.personaId}, ${d.clave}, ${d.serie ?? null}
    WHERE NOT EXISTS (
        SELECT 1 FROM crm_mensajes m WHERE m.persona_id = ${d.personaId} AND m.sentido = 'saliente' AND m.estado <> 'fallo'
          AND m.created_at > NOW() - make_interval(days => ${TOPE_DIAS}))
      AND NOT EXISTS (
        SELECT 1 FROM crm_flujo_envios e WHERE e.persona_id = ${d.personaId} AND e.tarea_id IS NULL
          AND e.created_at > NOW() - make_interval(days => ${TOPE_DIAS}))
    ON CONFLICT (flujo, persona_id, clave) DO NOTHING
    RETURNING id`;
  const id = reserva.rows[0]?.id;
  if (!id) {
    const ya = await sql`SELECT 1 FROM crm_flujo_envios WHERE flujo = ${f.tipo} AND persona_id = ${d.personaId} AND clave = ${d.clave}`;
    return { resultado: ya.rows[0] ? "repetido" : "tope" };
  }

  cupo.restantes--;
  const v = d.variables ?? {};
  try {
    const m = await despacharCorreo(
      actor,
      { personaId: d.personaId, oportunidadId: d.oportunidadId ?? null, asunto: conVariables(f.asunto, v), cuerpo: conVariables(f.cuerpo, v), categoria: f.info.categoria },
      { flujo: f.tipo, vendedor: null },
    );
    await sql`UPDATE crm_flujo_envios SET mensaje_id = ${m.id} WHERE id = ${id}`;
    if (cupo.espacioMs > 0) await new Promise((r) => setTimeout(r, cupo.espacioMs));
    return { resultado: "enviado", mensaje_id: m.id };
  } catch (e) {
    // Sin reserva, mañana se intenta otra vez. El mensaje fallido queda en el historial de la persona.
    await sql`DELETE FROM crm_flujo_envios WHERE id = ${id}`;
    console.error(`CRM flujo ${f.tipo} → persona ${d.personaId}:`, (e as Error).message);
    return { resultado: "fallo" };
  }
}

/** Cuenta los resultados de una corrida: `{ enviado: 3, tope: 1 }`. */
export function contar(rs: ResultadoEnvio[]): Partial<Record<ResultadoEnvio, number>> {
  const c: Partial<Record<ResultadoEnvio, number>> = {};
  for (const r of rs) c[r] = (c[r] ?? 0) + 1;
  return c;
}
