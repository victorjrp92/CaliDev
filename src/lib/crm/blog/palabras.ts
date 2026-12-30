import { ErrorCrm } from "../actor";

/**
 * Qué busca la gente en Google y cuántas veces al mes, de Google Ads a través
 * de DataForSEO. Cada consulta cuesta 0,09 USD (medido el 27-dic-2026), traiga
 * las palabras que traiga.
 */
export type Palabra = { palabra: string; volumen: number };
export type Buscador = (semillas: readonly string[], lugar: number) => Promise<{ palabras: Palabra[]; costo: number }>;

const VOLUMEN_MINIMO = 20;
const TOPE = 80;
/** Quien escribe el nombre de una empresa la busca a ella, no a nosotros; y usar marcas ajenas trae problemas. */
const AJENAS = /jaramillo|mora\b|bolivar|amarilo|sinco|zeus|opera\b|booking|airbnb|expedia|decameron|\briu\b|ibis|hilton|marriott|\blat\b|abogafin|lefebvre|aranzadi|siigo|alegra|\bsap\b|odoo|zoho|hubspot|salesforce|\bsena\b|huawei|xiaomi|\bsa\b|\bsas\b/;

export const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const slugDe = (s: string) => sinTildes(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

/** Deja una sola forma de cada búsqueda («bitacora de obra» y «bitácora de obra» son la misma), la de más volumen. */
export function limpiarPalabras(crudas: readonly { keyword?: unknown; search_volume?: unknown }[]): Palabra[] {
  const vistas = new Map<string, Palabra>();
  for (const c of crudas) {
    if (typeof c.keyword !== "string" || typeof c.search_volume !== "number" || c.search_volume < VOLUMEN_MINIMO) continue;
    const llave = sinTildes(c.keyword).trim();
    if (!llave || llave.length > 80 || AJENAS.test(llave)) continue;
    const antes = vistas.get(llave);
    // A igual volumen gana la que trae tilde: es la que se va a leer en el título.
    if (!antes || c.search_volume > antes.volumen || (c.search_volume === antes.volumen && c.keyword !== llave)) vistas.set(llave, { palabra: c.keyword.trim(), volumen: c.search_volume });
  }
  return [...vistas.values()].sort((a, b) => b.volumen - a.volumen).slice(0, TOPE);
}

const real: Buscador = async (semillas, lugar) => {
  const { DATAFORSEO_LOGIN: usuario, DATAFORSEO_PASSWORD: clave } = process.env;
  if (!usuario || !clave) throw new ErrorCrm(503, "sin_buscador", "Faltan DATAFORSEO_LOGIN y DATAFORSEO_PASSWORD: el agente no puede saber qué busca la gente.");
  const r = await fetch("https://api.dataforseo.com/v3/keywords_data/google_ads/keywords_for_keywords/live", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${usuario}:${clave}`).toString("base64")}`, "Content-Type": "application/json" },
    body: JSON.stringify([{ keywords: semillas, location_code: lugar, language_code: "es", sort_by: "search_volume" }]),
    signal: AbortSignal.timeout(60_000),
  });
  const tarea = r.ok ? (await r.json()).tasks?.[0] : null;
  if (!tarea || tarea.status_code !== 20000) throw new ErrorCrm(502, "buscador_fallo", `DataForSEO: ${tarea?.status_message ?? `HTTP ${r.status}`}`);
  return { palabras: limpiarPalabras(Array.isArray(tarea.result) ? tarea.result : []), costo: Number(tarea.cost) || 0 };
};

let actual: Buscador = real;
export function usarBuscador(fn: Buscador | null) {
  actual = fn ?? real;
}
export const buscarPalabras: Buscador = (semillas, lugar) => actual(semillas, lugar);
