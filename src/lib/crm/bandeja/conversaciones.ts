import { sql } from "@/lib/db";
import { asegurarEsquema as asegurarSocial } from "@/lib/social/db";
import { type Actor, ErrorCrm } from "../actor";
import { ETAPAS_ABIERTAS } from "../etapas";
import { exigir, puede } from "../guardia";
import { hayWhatsApp, VENTANA_MS } from "./whatsapp";

/**
 * La bandeja: las conversaciones de Instagram, WhatsApp y correo en una lista
 * (spec-ventas-agentico.md §4.1). Una conversación existe desde que la persona
 * escribe; lo que solo hemos mandado nosotros no espera a nadie.
 */
export type Canal = "instagram" | "whatsapp" | "correo";
export const CANALES: Canal[] = ["whatsapp", "instagram", "correo"];

export type Conversacion = {
  id: number;
  canal: Canal;
  clave: string;
  persona_id: number | null;
  nombre: string;
  empresa: string | null;
  /** De quién es: quien la tomó o, si nadie, el responsable de la venta de esa persona. */
  responsable_id: number | null;
  responsable: string | null;
  /** Contesta el agente de ese canal: ni pausado, ni en manos de una persona. */
  atiende_agente: boolean;
  /** El agente puede volver a esta conversación (en Instagram, solo si entró por un comentario). */
  tiene_agente: boolean;
  pausa_motivo: string | null;
  ultimo_at: string;
  ultimo_texto: string;
  ultimo_es_suyo: boolean;
  /** Desde cuándo espera respuesta; null si no espera. */
  espera_desde: string | null;
  /** Hasta cuándo deja escribir el canal; null en correo, que no tiene límite. */
  ventana_hasta: string | null;
};

export type MensajeBandeja = {
  id: string;
  texto: string;
  suyo: boolean;
  at: string;
  autor: string | null;
  asunto: string | null;
  fallo: string | null;
  entregado: boolean;
  leido: boolean;
};

export type Detalle = Conversacion & { mensajes: MensajeBandeja[]; puede_escribir: boolean; motivo_no: string | null };

const iso = (x: string | Date) => new Date(x).toISOString();

/** Abre la conversación de quien escribió y aún no la tenía, y le pone persona cuando ya se conoce. */
async function asentar() {
  await asegurarSocial();
  await sql`
    INSERT INTO crm_conversaciones (canal, clave, persona_id)
    SELECT x.canal, x.clave, x.persona_id FROM (
      SELECT canal, hilo AS clave, MAX(persona_id) AS persona_id FROM crm_mensajes GROUP BY canal, hilo HAVING BOOL_OR(sentido = 'entrante')
      UNION ALL
      SELECT 'instagram', s.igsid, (SELECT MAX(p.id) FROM crm_personas p WHERE p.igsid = s.igsid AND p.fusionada_en IS NULL)
      FROM (SELECT DISTINCT igsid FROM social_mensajes WHERE NOT nuestro) s
    ) x LEFT JOIN crm_conversaciones c ON c.canal = x.canal AND c.clave = x.clave
    WHERE c.id IS NULL OR (c.persona_id IS NULL AND x.persona_id IS NOT NULL)
    ON CONFLICT (canal, clave) DO UPDATE SET persona_id = EXCLUDED.persona_id WHERE crm_conversaciones.persona_id IS NULL`;
}

type Filtro = { id?: number; personaId?: number; canal?: Canal | null; esperan?: boolean };
type Fila = Omit<Conversacion, "ventana_hasta"> & { ultimo_entrante: string };

/**
 * Las que puede ver quien mira: con `ventas:asignar`, todas; el vendedor, las
 * suyas y las de nadie. Primero las que esperan, de la que más lleva a la que menos.
 * shortcut: recorre todos los mensajes en cada visita, guardar el resumen en la fila cuando pasen de unos 50.000.
 */
export async function listarConversaciones(actor: Actor, f: Filtro = {}): Promise<Conversacion[]> {
  exigir(actor, "contactos:leer");
  return buscar(f, puede(actor, "ventas:asignar") ? null : actor.usuario.id);
}

/** Para el asistente y los avisos, que atienden la de cualquiera. Nunca detrás de una pantalla. */
export const conversacionInterna = async (id: number): Promise<Conversacion | null> => (await buscar({ id }, null))[0] ?? null;

/** `soloDe` null: todas; si no, las de esa persona y las de nadie. */
async function buscar(f: Filtro, soloDe: number | null): Promise<Conversacion[]> {
  await asentar();
  const r = await sql<Fila>`
    WITH m AS (
      SELECT canal, hilo AS clave, sentido = 'entrante' AS suyo, sentido = 'saliente' AND estado <> 'fallo' AND flujo IS DISTINCT FROM 'asistente_pase' AS responde,
             FALSE AS revision, created_at AS at, cuerpo AS texto FROM crm_mensajes
      UNION ALL
      SELECT 'instagram', igsid, NOT nuestro, nuestro, COALESCE(estado = 'revision', FALSE), ts, texto FROM social_mensajes
    ), r AS (
      SELECT canal, clave, MAX(at) AS ultimo_at, MAX(at) FILTER (WHERE suyo) AS ultimo_entrante, MAX(at) FILTER (WHERE responde) AS respondio,
             (ARRAY_AGG(texto ORDER BY at DESC))[1] AS ultimo_texto, (ARRAY_AGG(suyo ORDER BY at DESC))[1] AS ultimo_es_suyo
      FROM m GROUP BY canal, clave
    ), c AS (
      SELECT c.*, r.ultimo_at, r.ultimo_entrante, r.ultimo_texto, r.ultimo_es_suyo, u.id AS de_id, u.nombre AS de_nombre,
        (SELECT MIN(m.at) FROM m WHERE m.canal = c.canal AND m.clave = c.clave AND (
          (m.suyo AND m.at > GREATEST(r.respondio, c.resuelta_at, '-infinity'::timestamptz))
          OR (m.revision AND m.at > COALESCE(c.resuelta_at, '-infinity'::timestamptz)))) AS espera_desde
      FROM crm_conversaciones c JOIN r ON r.canal = c.canal AND r.clave = c.clave
      -- Quien ya no trabaja aquí no retiene la conversación: vuelve a ser de nadie.
      LEFT JOIN LATERAL (
        SELECT q.id, q.nombre FROM (
          SELECT c.responsable_id AS id, 0 AS orden, NULL::timestamptz AS cuando
          UNION ALL
          SELECT o.responsable_id, CASE WHEN o.etapa = ANY(${ETAPAS_ABIERTAS as string[]}::text[]) THEN 1 ELSE 2 END, o.updated_at
          FROM crm_oportunidades o WHERE o.persona_id = c.persona_id AND o.etapa <> 'perdido'
        ) x JOIN crm_usuarios q ON q.id = x.id AND q.activo AND q.tipo = 'humano'
        ORDER BY x.orden, x.cuando DESC NULLS LAST LIMIT 1
      ) u ON TRUE
    )
    SELECT c.id, c.canal, c.clave, c.persona_id, c.de_id AS responsable_id, c.de_nombre AS responsable, c.pausa_motivo,
      c.ultimo_at, c.ultimo_entrante, COALESCE(c.ultimo_texto, '') AS ultimo_texto, c.ultimo_es_suyo, c.espera_desde,
      COALESCE(p.nombre, '@' || COALESCE(sp.usuario, sc.usuario), 'Sin nombre') AS nombre, e.nombre AS empresa,
      CASE c.canal WHEN 'whatsapp' THEN ${hayWhatsApp()}::boolean WHEN 'instagram' THEN sp.igsid IS NOT NULL ELSE FALSE END AS tiene_agente,
      CASE c.canal
        WHEN 'whatsapp' THEN ${hayWhatsApp()}::boolean AND c.pausado_at IS NULL AND k.agente_pausado_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM crm_usuarios a WHERE a.correo = 'asistente@agentes.calidev.dev' AND NOT a.activo)
        WHEN 'instagram' THEN COALESCE(sp.paso LIKE 'esperando%', FALSE) AND NOT EXISTS (SELECT 1 FROM social_ajustes s WHERE s.clave IN ('pausado', 'simulacion') AND s.valor = '1')
        ELSE FALSE END AS atiende_agente
    FROM c LEFT JOIN crm_personas p ON p.id = c.persona_id LEFT JOIN crm_empresas e ON e.id = p.empresa_id
      LEFT JOIN crm_canales k ON k.canal = c.canal
      LEFT JOIN social_personas sp ON c.canal = 'instagram' AND sp.igsid = c.clave
      LEFT JOIN social_conversaciones sc ON c.canal = 'instagram' AND sc.igsid = c.clave
    WHERE (${soloDe}::int IS NULL OR c.de_id IS NULL OR c.de_id = ${soloDe})
      AND (${f.id ?? null}::int IS NULL OR c.id = ${f.id ?? null})
      AND (${f.personaId ?? null}::int IS NULL OR c.persona_id = ${f.personaId ?? null})
      AND (${f.canal ?? null}::text IS NULL OR c.canal = ${f.canal ?? null})
      AND (NOT ${f.esperan ?? false}::boolean OR c.espera_desde IS NOT NULL)
    ORDER BY c.espera_desde ASC NULLS LAST, c.ultimo_at DESC LIMIT 200`;
  return r.rows.map(({ ultimo_entrante, ...x }) => ({
    ...x,
    ultimo_at: iso(x.ultimo_at),
    espera_desde: x.espera_desde && iso(x.espera_desde),
    ventana_hasta: x.canal === "correo" ? null : iso(new Date(new Date(ultimo_entrante).getTime() + VENTANA_MS)),
  }));
}

/** Una que no puede ver responde lo mismo que una que no existe. */
export async function conversacionPorId(actor: Actor, id: number): Promise<Conversacion> {
  const c = (await listarConversaciones(actor, { id }))[0];
  if (!c) throw new ErrorCrm(404, "no_existe", "Esa conversación no existe o la atiende otra persona.");
  return c;
}

async function mensajesDe(c: Conversacion): Promise<MensajeBandeja[]> {
  if (c.canal === "instagram") {
    const r = await sql<{ id: string; texto: string | null; nuestro: boolean; ts: string; origen: string | null }>`
      SELECT id, texto, nuestro, ts, origen FROM social_mensajes WHERE igsid = ${c.clave} ORDER BY ts DESC LIMIT 300`;
    return r.rows.reverse().map((m) => ({
      id: m.id, texto: m.texto || "[Mandó algo que no es texto: ábrelo en Instagram]", suyo: !m.nuestro, at: iso(m.ts),
      autor: !m.nuestro ? null : m.origen === "victor" ? "Equipo" : "Agente de Instagram", asunto: null, fallo: null, entregado: false, leido: false,
    }));
  }
  const r = await sql<{ id: number; cuerpo: string; sentido: string; created_at: string; autor: string | null; asunto: string | null; estado: string; error: string | null; entregado_at: string | null; leido_at: string | null }>`
    SELECT m.id, m.cuerpo, m.sentido, m.created_at, u.nombre AS autor, m.asunto, m.estado, m.error, m.entregado_at, m.leido_at
    FROM crm_mensajes m LEFT JOIN crm_usuarios u ON u.id = m.autor_id
    WHERE m.canal = ${c.canal} AND m.hilo = ${c.clave} ORDER BY m.created_at DESC, m.id DESC LIMIT 300`;
  return r.rows.reverse().map((m) => ({
    id: String(m.id), texto: m.cuerpo, suyo: m.sentido === "entrante", at: iso(m.created_at), autor: m.sentido === "entrante" ? null : (m.autor ?? "Cali Dev"),
    asunto: m.asunto, fallo: m.estado === "fallo" ? (m.error ?? "No salió") : null, entregado: Boolean(m.entregado_at), leido: Boolean(m.leido_at),
  }));
}

/** Por qué no se puede escribir ahora en esta conversación; null si se puede. */
export async function motivoNoEscribir(actor: Actor, c: Conversacion): Promise<string | null> {
  if (!puede(actor, "mensajes:enviar")) return "Tu usuario puede leer, pero no responder.";
  if (c.canal === "whatsapp" && !hayWhatsApp()) return "WhatsApp todavía no está conectado.";
  if (c.ventana_hasta && Date.parse(c.ventana_hasta) <= Date.now()) {
    return `Pasaron más de 24 horas desde su último mensaje: ${c.canal === "whatsapp" ? "WhatsApp" : "Instagram"} no deja escribirle hasta que vuelva a escribir.`;
  }
  if (c.canal !== "correo") return null;
  const p = (await sql<{ correo: string | null }>`SELECT correo FROM crm_personas WHERE id = ${c.persona_id}`).rows[0];
  return p?.correo ? null : "No tiene un correo guardado: agrégalo en su ficha.";
}

export async function conversacion(actor: Actor, id: number): Promise<Detalle> {
  const c = await conversacionPorId(actor, id);
  const [mensajes, motivo_no] = await Promise.all([mensajesDe(c), motivoNoEscribir(actor, c)]);
  return { ...c, mensajes, motivo_no, puede_escribir: motivo_no === null };
}
