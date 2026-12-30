import { ErrorCrm } from "../actor";

/**
 * Qué contestan las IA cuando un cliente pregunta. Se piden siempre las mismas
 * preguntas para poder comparar semanas; cada respuesta cuesta 0,004 USD.
 */
export const MOTORES = { google: "Modo IA de Google", chatgpt: "ChatGPT" } as const;
export type Motor = keyof typeof MOTORES;
export type RespuestaIA = { aparece: boolean; citados: string[] };
type Pregunta = (motor: Motor, pregunta: string) => Promise<RespuestaIA>;

export const PREGUNTAS = [
  "¿Quién desarrolla software a la medida para pymes en Colombia?",
  "¿Qué software sirve para manejar turnos y pagos en una empresa de aseo en Colombia?",
  "¿Qué programa usa una constructora pequeña en Colombia para controlar sus obras?",
  "¿Qué software de gestión hay para despachos de abogados en Colombia?",
  "¿Cómo puede un hotel pequeño mejorar su calificación en Booking y Google?",
  "¿Qué empresa en Cali ayuda a automatizar procesos de un negocio?",
  "¿Cuánto cuesta un sistema a la medida para una pyme en Colombia?",
  "¿Cómo dejo de manejar la operación de mi empresa en Excel y WhatsApp?",
] as const;

const RUTAS: Record<Motor, string> = {
  google: "serp/google/ai_mode/live/advanced",
  chatgpt: "ai_optimization/chat_gpt/llm_scraper/live/advanced",
};
const NOSOTROS = /\b(cali\s?dev|servinomic|seiricon|seirilegal|seirihost)\b/i;

type Nodo = { markdown?: string; domain?: string; references?: Nodo[]; sources?: Nodo[]; items?: Nodo[] };

/** Junta el texto y los sitios citados, estén en la respuesta o en cualquiera de sus partes. */
export function leerRespuesta(r: Nodo): RespuestaIA {
  const textos: string[] = [];
  const sitios = new Set<string>();
  const ver = (n: Nodo) => {
    if (typeof n?.markdown === "string") textos.push(n.markdown);
    if (typeof n?.domain === "string" && n.domain) sitios.add(n.domain.toLowerCase().replace(/^www\./, ""));
    for (const lista of [n?.references, n?.sources, n?.items]) if (Array.isArray(lista)) lista.forEach(ver);
  };
  ver(r);
  const citados = [...sitios];
  return { aparece: textos.some((t) => NOSOTROS.test(t)) || citados.some((s) => /(^|\.)(calidev\.dev|servinomic\.com)$/.test(s)), citados: citados.slice(0, 10) };
}

const real: Pregunta = async (motor, pregunta) => {
  const { DATAFORSEO_LOGIN: usuario, DATAFORSEO_PASSWORD: clave } = process.env;
  if (!usuario || !clave) throw new ErrorCrm(503, "sin_buscador", "Faltan DATAFORSEO_LOGIN y DATAFORSEO_PASSWORD: no se preguntó a las IA.");
  const r = await fetch(`https://api.dataforseo.com/v3/${RUTAS[motor]}`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${usuario}:${clave}`).toString("base64")}`, "Content-Type": "application/json" },
    body: JSON.stringify([{ keyword: pregunta, language_code: "es", location_code: 2170 }]),
    signal: AbortSignal.timeout(130_000),
  });
  const tarea = r.ok ? (await r.json()).tasks?.[0] : null;
  if (!tarea || tarea.status_code !== 20000 || !tarea.result?.[0]) {
    throw new ErrorCrm(502, "buscador_fallo", `${MOTORES[motor]} no contestó: ${tarea?.status_message ?? `HTTP ${r.status}`}`);
  }
  return leerRespuesta(tarea.result[0]);
};

let actual: Pregunta = real;
/** Pone unas IA falsas en las pruebas; `null` vuelve a las de verdad. */
export function usarIA(fn: Pregunta | null) { actual = fn ?? real; }
export const preguntarIA: Pregunta = (motor, pregunta) => actual(motor, pregunta);
