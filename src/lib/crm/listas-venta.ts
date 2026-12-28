/**
 * Listas cerradas de Ventas (spec-vendedor §5, ola 3 del 8-dic-2026), sin base
 * de datos: las usan la API, la UI y la fase 2, que aprende de qué origen y
 * qué motivo de pérdida se repiten. Texto libre solo en «otro».
 */

/** Cómo llegó la oportunidad. Instagram, web, WhatsApp y correo son entrantes; el resto, salida o red. */
export const ORIGENES = {
  instagram: "Instagram",
  web: "Web (landing o formulario)",
  whatsapp: "WhatsApp",
  correo: "Correo",
  referido: "Referido",
  prospeccion: "Prospección",
  evento: "Evento",
  otro: "Otro",
} as const;
export type Origen = keyof typeof ORIGENES;
export const esOrigen = (v: unknown): v is Origen => typeof v === "string" && Object.hasOwn(ORIGENES, v);

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/**
 * Lleva un origen escrito a mano (datos viejos, sincronización, API) a la
 * lista. Lo que no se reconoce queda «otro»; quien llama guarda el texto
 * original en `origen_detalle` para no perderlo. Vacío → null.
 */
export function normalizarOrigen(v: string | null | undefined): Origen | null {
  if (v == null || !String(v).trim()) return null;
  const s = sinTildes(String(v));
  if (esOrigen(s)) return s;
  if (/insta|\big\b|\bdm\b/.test(s)) return "instagram";
  if (/whats|\bwa\b/.test(s)) return "whatsapp";
  if (/landing|formulario|\bweb\b|sitio|pagina|contacto/.test(s)) return "web";
  if (/correo|e-?mail|\bmail\b/.test(s)) return "correo";
  if (/referid|recomend/.test(s)) return "referido";
  if (/prospec|\bfrio\b|dataforseo|google maps/.test(s)) return "prospeccion";
  if (/evento|feria|charla|taller/.test(s)) return "evento";
  return "otro";
}

/** Por qué se perdió. «Otro» exige escribir cuál. */
export const MOTIVOS_PERDIDA = {
  precio: "Precio",
  ya_tiene: "Ya usa otra cosa (Excel, otro sistema)",
  competencia: "Eligió a otro proveedor",
  no_es_momento: "No es el momento",
  sin_respuesta: "Dejó de responder",
  no_califica: "No califica (tamaño, rubro, presupuesto)",
  otro: "Otro",
} as const;
export type MotivoPerdida = keyof typeof MOTIVOS_PERDIDA;
export const esMotivoPerdida = (v: unknown): v is MotivoPerdida => typeof v === "string" && Object.hasOwn(MOTIVOS_PERDIDA, v);

/** El texto que queda en `motivo_perdida` (lo que se lee en las listas): la etiqueta, y el detalle si lo hay. */
export function textoMotivoPerdida(clave: MotivoPerdida, detalle: string | null | undefined): string {
  const d = detalle?.trim();
  if (clave === "otro") return d || MOTIVOS_PERDIDA.otro;
  return d ? `${MOTIVOS_PERDIDA[clave]}: ${d}` : MOTIVOS_PERDIDA[clave];
}

/**
 * Solo para las perdidas de antes de la lista (texto libre): la clave que
 * más se parece. Lo que no se reconoce queda «otro» y el texto se conserva.
 */
export function adivinarMotivoPerdida(texto: string | null | undefined): MotivoPerdida {
  const s = sinTildes(texto ?? "");
  if (/precio|caro|presupuesto alto|costoso/.test(s)) return "precio";
  if (/excel|ya (tiene|usa)|sistema propio|otro sistema/.test(s)) return "ya_tiene";
  if (/otro proveedor|competencia|eligio a|se fue con/.test(s)) return "competencia";
  if (/momento|mas adelante|despues|ahora no|el otro ano/.test(s)) return "no_es_momento";
  if (/no (respond|contest)|sin respuesta|dejo de responder|fantasma/.test(s)) return "sin_respuesta";
  if (/no califica|muy peque|no aplica/.test(s)) return "no_califica";
  return "otro";
}
