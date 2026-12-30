import { sql } from "@/lib/db";
import type { Actor } from "../actor";
import { diaColombia } from "../agenda";
import { auditar } from "../auditoria";
import { esHabil, masDiasHabiles } from "../festivos";
import { exigir } from "../guardia";
import { type Buzon, hayBuzon } from "./buzon";
import { armarSegundo, FIRMA } from "./correo";
import { type Producto, PRODUCTOS } from "./productos";
import { DIAS_PARA_INSISTIR } from "./prospectos";
import { avisar, SITIO } from "./reparto";

/**
 * El correo que sale solo: uno por corrida, en horario de oficina de Colombia.
 * Cada empresa recibe un correo y, si no contesta en cinco días hábiles, otro.
 * Los primeros 30 esperan la aprobación de una persona.
 */
export const CON_APROBACION = 30;
const TOPE_INICIO = 10;
const TOPE = 20;
const DIAS_DE_INICIO = 14;
/** 5 % de los últimos 40. */
const MUESTRA = 40;
const REBOTES = 2;
const FALLOS_POR_DIA = 3;

const CON_CORREO = (Object.entries(PRODUCTOS) as [string, Producto][]).filter(([, p]) => !p.soloLlamada);
const SEGUNDOS = JSON.stringify(Object.fromEntries(CON_CORREO.map(([clave, p]) => [clave, `${armarSegundo(p)}\n\n${FIRMA}`])));

type Fila = { id: number; prospecto_id: number; numero: 1 | 2; para: string; asunto: string; cuerpo: string; hilo: string | null };
export type Envio = { estado: "enviado" | "nada" | "fuera_de_horario" | "pausado" | "fallo"; prospecto?: number; error?: string };

export async function enviarSiguiente(agente: Actor, buzon: Buzon, ahora: Date): Promise<Envio> {
  const { dia, desde } = diaColombia(null, ahora);
  const hora = (ahora.getTime() - desde.getTime()) / 36e5;
  if (!esHabil(dia) || hora < 8 || hora >= 17) return { estado: "fuera_de_horario" };
  await cerrarCortados();
  if (await frenado()) return { estado: "pausado" };
  const s = await situacion(dia);
  if (s.fallos >= FALLOS_POR_DIA) return { estado: "nada" };

  const f = (await tomar(() => segundo(agente, buzon.direccion, dia, s.tope, ahora))) ?? (await tomar(() => primero(agente, buzon.direccion, dia, s.tope, ahora)));
  if (!f) return { estado: "nada" };
  try {
    const { id, hilo } = await buzon.enviar({ para: f.para, asunto: f.asunto, texto: f.cuerpo, hilo: f.hilo });
    await sql`UPDATE crm_correos_frios SET mensaje_id = ${id}, hilo = ${hilo} WHERE id = ${f.id}`;
  } catch (e) {
    const error = (e as Error).message;
    await fallar(f.id, error);
    return { estado: "fallo", prospecto: f.prospecto_id, error: `No salió el correo a ${f.para}: ${error}` };
  }
  await auditar(agente, "enviar", "prospecto", f.prospecto_id, null, { numero: f.numero, para: f.para });
  return { estado: "enviado", prospecto: f.prospecto_id };
}

/** Si otra corrida reservó el mismo turno o la misma empresa, esta no envía. */
async function tomar(reservar: () => Promise<Fila | undefined>): Promise<Fila | undefined> {
  try {
    return await reservar();
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return undefined;
    throw e;
  }
}

async function primero(agente: Actor, de: string, dia: string, tope: number, ahora: Date) {
  return (await sql<Fila>`
    WITH hoy AS (SELECT COUNT(*)::int AS n FROM crm_correos_frios WHERE dia = ${dia}),
    elegido AS (
      SELECT p.id FROM crm_prospectos p, hoy
      WHERE hoy.n < ${tope} AND p.estado = 'listo' AND p.asignado_a IS NULL AND p.correo IS NOT NULL AND p.asunto IS NOT NULL AND p.cuerpo IS NOT NULL
        AND p.producto = ANY(${CON_CORREO.map(([clave]) => clave)}::text[])
        AND (p.aprobado_at IS NOT NULL OR (SELECT COUNT(*) FROM crm_correos_frios WHERE numero = 1 AND error IS NULL) >= ${CON_APROBACION})
        AND NOT EXISTS (SELECT 1 FROM crm_correos_frios f WHERE f.prospecto_id = p.id OR lower(f.para) = lower(p.correo))
        AND NOT EXISTS (SELECT 1 FROM crm_no_contactar n WHERE n.valor IN (p.dominio, lower(p.correo), split_part(lower(p.correo), '@', 2)))
        AND NOT EXISTS (SELECT 1 FROM crm_personas c WHERE lower(c.correo) = lower(p.correo))
      ORDER BY p.aprobado_at IS NULL, p.puntos DESC, p.id LIMIT 1 FOR UPDATE OF p SKIP LOCKED),
    tomado AS (
      UPDATE crm_prospectos p SET estado = 'contactado', contactado_por = ${agente.usuario.id}, contactado_at = ${ahora}, updated_at = NOW()
      FROM elegido e WHERE p.id = e.id RETURNING p.id, p.correo, p.asunto, p.cuerpo)
    INSERT INTO crm_correos_frios (prospecto_id, numero, de, para, asunto, cuerpo, dia, turno)
    SELECT t.id, 1, ${de}, t.correo, t.asunto, t.cuerpo || ${`\n\n${FIRMA}`}, ${dia}, hoy.n + 1 FROM tomado t, hoy RETURNING *`).rows[0];
}

async function segundo(agente: Actor, de: string, dia: string, tope: number, ahora: Date) {
  let limite = dia;
  while (masDiasHabiles(limite, DIAS_PARA_INSISTIR) > dia) limite = new Date(Date.parse(limite) - 864e5).toISOString().slice(0, 10);
  // Una respuesta sin clasificar todavía también detiene el segundo: solo lo deja pasar una automática.
  return (await sql<Fila>`
    WITH hoy AS (SELECT COUNT(*)::int AS n FROM crm_correos_frios WHERE dia = ${dia}),
    elegido AS (
      SELECT p.id, p.producto, f.para, f.asunto, f.hilo FROM hoy, crm_prospectos p JOIN crm_correos_frios f ON f.prospecto_id = p.id AND f.numero = 1
      WHERE hoy.n < ${tope} AND p.estado = 'contactado' AND p.insistido_at IS NULL
        AND f.hilo IS NOT NULL AND f.error IS NULL AND NOT f.rebote AND f.dia <= ${limite}
        AND NOT EXISTS (SELECT 1 FROM crm_correo_respuestas r WHERE r.prospecto_id = p.id AND r.clase IS DISTINCT FROM 'automatica')
        AND NOT EXISTS (SELECT 1 FROM crm_no_contactar n WHERE n.valor IN (p.dominio, lower(f.para), split_part(lower(f.para), '@', 2)))
      ORDER BY f.id LIMIT 1 FOR UPDATE OF p SKIP LOCKED),
    tomado AS (UPDATE crm_prospectos p SET insistido_at = ${ahora}, updated_at = NOW() FROM elegido e WHERE p.id = e.id RETURNING e.*)
    INSERT INTO crm_correos_frios (prospecto_id, numero, de, para, asunto, cuerpo, hilo, dia, turno)
    SELECT t.id, 2, ${de}, t.para, t.asunto, ${SEGUNDOS}::jsonb ->> t.producto, t.hilo, ${dia}, hoy.n + 1 FROM tomado t, hoy RETURNING *`).rows[0];
}

/**
 * No se reintenta: un envío que falló pudo haber salido. El primero vuelve a
 * «Por enviar» con su error, y desde ahí lo resuelve una persona o una llamada.
 */
async function fallar(id: number, error: string): Promise<void> {
  await sql`
    WITH fila AS (UPDATE crm_correos_frios SET error = ${error.slice(0, 500)} WHERE id = ${id} RETURNING prospecto_id, numero)
    UPDATE crm_prospectos p SET estado = 'listo', aprobado_por = NULL, aprobado_at = NULL, updated_at = NOW()
    FROM fila WHERE p.id = fila.prospecto_id AND fila.numero = 1 AND p.estado = 'contactado'`;
}

/** Una función que murió entre reservar y enviar deja la fila sin mensaje ni error. */
async function cerrarCortados(): Promise<void> {
  const cortados = await sql<{ id: number }>`SELECT id FROM crm_correos_frios WHERE mensaje_id IS NULL AND error IS NULL AND created_at < NOW() - INTERVAL '10 minutes'`;
  for (const { id } of cortados.rows) await fallar(id, "El envío se cortó a la mitad.");
}

/** Demasiados rebotes seguidos hunden la reputación del buzón: se detiene y lo reanuda una persona. */
async function frenado(): Promise<boolean> {
  const e = (await sql<{ pausado: boolean; rebotes: number }>`
    SELECT e.pausado_at IS NOT NULL AS pausado, (
      SELECT COUNT(*) FILTER (WHERE u.rebote)::int FROM (
        SELECT f.rebote FROM crm_correos_frios f WHERE f.error IS NULL AND f.created_at > COALESCE(e.reanudado_at, '-infinity') ORDER BY f.id DESC LIMIT ${MUESTRA}) u) AS rebotes
    FROM crm_correo_frio_estado e WHERE e.id = 1`).rows[0];
  if (e.pausado) return true;
  if (e.rebotes <= REBOTES) return false;
  const motivo = `Rebotaron ${e.rebotes} de los últimos ${MUESTRA} correos.`;
  const r = await sql`UPDATE crm_correo_frio_estado SET pausado_at = NOW(), pausa_motivo = ${motivo} WHERE id = 1 AND pausado_at IS NULL RETURNING id`;
  if (r.rows[0]) await avisarDuenos("El correo a prospectos se detuvo", `${motivo} No sale ninguno más hasta que alguien revise esas direcciones y lo reanude:\n\n${SITIO()}/crm/prospectos?vista=listo`);
  return true;
}

export async function avisarDuenos(asunto: string, texto: string): Promise<void> {
  const duenos = await sql<{ correo: string }>`SELECT correo FROM crm_usuarios WHERE tipo = 'humano' AND rol = 'dueno' AND activo ORDER BY id`;
  for (const { correo } of duenos.rows) await avisar(correo, asunto, texto);
}

async function situacion(dia: string) {
  const r = (await sql<{ primeros: number; hoy: number; fallos: number; tope: number }>`
    SELECT COUNT(*) FILTER (WHERE numero = 1 AND error IS NULL)::int AS primeros, COUNT(*) FILTER (WHERE dia = ${dia})::int AS hoy,
      COUNT(*) FILTER (WHERE dia = ${dia} AND error IS NOT NULL)::int AS fallos,
      CASE WHEN MIN(dia) FILTER (WHERE error IS NULL) <= ${dia}::date - ${DIAS_DE_INICIO}::int THEN ${TOPE}::int ELSE ${TOPE_INICIO}::int END AS tope
    FROM crm_correos_frios`).rows[0];
  return r;
}

export type EstadoCorreo = {
  conectado: boolean;
  pausado_at: string | null;
  pausa_motivo: string | null;
  ultima_at: string | null;
  ultimo_error: string | null;
  sin_empresa: number;
  primeros: number;
  hoy: number;
  tope: number;
};

export async function estadoCorreo(actor: Actor): Promise<EstadoCorreo> {
  exigir(actor, "ventas:asignar");
  const e = (await sql<Omit<EstadoCorreo, "conectado" | "primeros" | "hoy" | "tope">>`
    SELECT pausado_at, pausa_motivo, ultima_at, ultimo_error,
      (SELECT COUNT(*)::int FROM crm_correo_respuestas WHERE prospecto_id IS NULL AND recibido_at > NOW() - INTERVAL '7 days') AS sin_empresa
    FROM crm_correo_frio_estado WHERE id = 1`).rows[0];
  return { conectado: hayBuzon(), ...e, ...(await situacion(diaColombia().dia)) };
}

export async function pausarCorreo(actor: Actor, pausar: boolean): Promise<void> {
  exigir(actor, "aprobaciones:decidir");
  if (pausar) await sql`UPDATE crm_correo_frio_estado SET pausado_at = COALESCE(pausado_at, NOW()), pausa_motivo = COALESCE(pausa_motivo, ${`Lo pausó ${actor.usuario.nombre}.`}) WHERE id = 1`;
  else await sql`UPDATE crm_correo_frio_estado SET pausado_at = NULL, pausa_motivo = NULL, reanudado_at = NOW() WHERE id = 1`;
  await auditar(actor, pausar ? "pausar" : "reanudar", "correo_frio", 1, null, null);
}
