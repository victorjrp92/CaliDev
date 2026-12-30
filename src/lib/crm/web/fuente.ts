/**
 * De dónde llega una visita y con qué navega, a partir de lo que el navegador
 * ya manda. Sin base de datos ni DOM, para poder probarlo.
 */
export const FUENTES = {
  anuncio: "Anuncio",
  ia: "Respuesta de IA",
  buscador: "Buscador",
  red: "Red social",
  correo: "Correo",
  referido: "Otra web",
  directo: "Directo",
} as const;
export type Fuente = keyof typeof FUENTES;

const IA = /(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai|deepseek\.com|meta\.ai|grok\.com)$/;
const BUSCADOR = /(^|\.)(google\.[a-z.]{2,6}|bing\.com|duckduckgo\.com|yahoo\.com|ecosia\.org|search\.brave\.com|startpage\.com|qwant\.com|com\.google\.android\.googlequicksearchbox)$/;
const REDES: [RegExp, string][] = [
  [/(^|\.)instagram\.com$|^instagram$|^ig$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$|^facebook$|^fb$/, "Facebook"],
  [/(^|\.)(linkedin\.com|lnkd\.in|com\.linkedin\.android)$|^linkedin$/, "LinkedIn"],
  [/(^|\.)tiktok\.com$|^tiktok$/, "TikTok"],
  [/(^|\.)(youtube\.com|youtu\.be)$|^youtube$/, "YouTube"],
  [/(^|\.)(whatsapp\.com|wa\.me|com\.whatsapp(\.w4b)?)$|^whatsapp$/, "WhatsApp"],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$|^(x|twitter)$/, "X"],
  [/(^|\.)(threads\.(net|com))$|^threads$/, "Threads"],
];
const CORREO = /^mail\.google\.com$|(^|\.)(outlook\.(live|office)\.com|mail\.yahoo\.com)$|^com\.google\.android\.gm$/;
const PAGADO = /^(cpc|ppc|paid|paid_?social|ads?|anuncio)$/;

/** El sitio que la mandó: `https://www.x.com/algo` → `x.com`; una app de Android → su paquete. */
const hostDe = (url: string) => {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
};
const redDe = (x: string) => REDES.find(([patron]) => patron.test(x))?.[1];

/** `null` = viene de una página nuestra: la visita ya tiene su fuente. */
export function fuenteDe(referente: string, busqueda: string, propios: string[]): { fuente: Fuente; detalle: string | null } | null {
  const q = new URLSearchParams(busqueda);
  const utm = (q.get("utm_source") ?? "").trim().toLowerCase().slice(0, 60);
  const campana = q.get("utm_campaign")?.trim().slice(0, 80) || null;
  const host = hostDe(referente);

  if (q.has("gclid") || q.has("gbraid") || q.has("wbraid") || PAGADO.test((q.get("utm_medium") ?? "").toLowerCase())) {
    return { fuente: "anuncio", detalle: campana ?? redDe(utm) ?? (utm || (q.has("fbclid") ? "Facebook" : "Google")) };
  }
  // Un `?utm_source` en un enlace nuestro no cambia la fuente de quien ya estaba dentro.
  if (host && propios.includes(host)) return null;
  for (const x of [utm, host]) {
    if (!x) continue;
    if (IA.test(x)) return { fuente: "ia", detalle: x };
    if (CORREO.test(x) || (x === utm && /^(email|correo|newsletter)$/.test(x))) return { fuente: "correo", detalle: campana };
    if (BUSCADOR.test(x) || (x === utm && x === "google")) return { fuente: "buscador", detalle: /google/.test(x) ? "Google" : x };
    const red = redDe(x);
    if (red) return { fuente: "red", detalle: red };
  }
  // El código de Instagram (`?c=`) y la marca de Facebook llegan aunque la app oculte de dónde viene.
  if (q.has("c")) return { fuente: "red", detalle: "Instagram" };
  if (q.has("fbclid")) return { fuente: "red", detalle: "Facebook" };
  if (utm) return { fuente: "referido", detalle: utm };
  return host ? { fuente: "referido", detalle: host.slice(0, 80) } : { fuente: "directo", detalle: null };
}

/** Robots que se anuncian, vistas previas de enlaces y herramientas. Sin navegador declarado tampoco cuenta. */
export const esRobot = (ua: string) =>
  !/mozilla\//i.test(ua) || /bot\b|bot\/|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|facebookexternalhit|whatsapp\/|python|curl|wget|axios|monitor|uptime|scrap|gptbot|-user\//i.test(ua);

export const dispositivoDe = (ua: string): "movil" | "tableta" | "computador" =>
  /ipad|tablet|android(?!.*mobile)/i.test(ua) ? "tableta" : /mobi|iphone|android/i.test(ua) ? "movil" : "computador";
