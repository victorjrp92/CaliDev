import { ErrorCrm } from "../actor";

/**
 * Busca negocios en Google Maps por DataForSEO: 0,002 USD por ciudad y hasta
 * 100 negocios. Las pruebas cambian la búsqueda con `usarMapas`.
 */
export type Negocio = {
  nombre: string;
  categoria: string | null;
  /** Sin web propia los dos van en null: la empresa solo sirve para llamarla. */
  url: string | null;
  dominio: string | null;
  telefono: string | null;
  calificacion: number | null;
  resenas: number;
};
export type Mapas = (que: string, ubicacion: number) => Promise<{ negocios: Negocio[]; costo: number }>;

/** Redes, directorios y páginas de reservas: no son la web de la empresa y no publican su correo. */
const NO_ES_WEB = /(^|\.)(facebook|instagram|linktr|wa|google|business|tiktok|youtube|paginasamarillas|booking|airbnb|expedia|tripadvisor|hoteles|despegar)\./i;
const ENTIDAD = /(^|\.)(edu|gov|mil)\.|\.gov\.|\.edu\./i;

/** Ciudades comprobadas en la lista de DataForSEO; una inventada devolvería la de otro país. */
export const CIUDADES: Record<string, number> = {
  Cali: 1003668, Medellín: 1003654, Bogotá: 1003659, Pereira: 1003665, Bucaramanga: 1003666, Barranquilla: 9048059, Cartagena: 9226733,
};

export const dominioDe = (d: string) => d.trim().toLowerCase().replace(/^www\./, "");

/** Solo números de Colombia, en el formato +57…: con otro formato el mismo teléfono entraría dos veces. */
export const telefonoDe = (t: string | undefined) => {
  const n = (t ?? "").replace(/[^\d+]/g, "");
  return /^\+57\d{7,11}$/.test(n) ? n : null;
};

type Item = { title?: string; category?: string; domain?: string; url?: string; phone?: string; rating?: { value?: number; votes_count?: number } };

const enMaps: Mapas = async (que, ubicacion) => {
  const { DATAFORSEO_LOGIN: usuario, DATAFORSEO_PASSWORD: clave } = process.env;
  if (!usuario || !clave) throw new ErrorCrm(503, "sin_buscador", "Faltan DATAFORSEO_LOGIN y DATAFORSEO_PASSWORD: no se pueden buscar empresas nuevas.");
  const r = await fetch("https://api.dataforseo.com/v3/serp/google/maps/live/advanced", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${usuario}:${clave}`).toString("base64")}`, "Content-Type": "application/json" },
    body: JSON.stringify([{ keyword: que, language_code: "es", location_code: ubicacion, depth: 100 }]),
    signal: AbortSignal.timeout(30_000),
  });
  const tarea = r.ok ? (await r.json()).tasks?.[0] : null;
  if (!tarea || tarea.status_code !== 20000) throw new ErrorCrm(502, "buscador_fallo", `La búsqueda en Google Maps falló: ${tarea?.status_message ?? `HTTP ${r.status}`}`);
  const items: Item[] = tarea.result?.[0]?.items ?? [];
  const negocios = items
    .filter((x) => x.title && !ENTIDAD.test(x.domain ?? ""))
    .map((x) => {
      const dominio = x.domain && !NO_ES_WEB.test(x.domain) ? dominioDe(x.domain) : null;
      return {
        nombre: x.title!.slice(0, 200),
        categoria: x.category ?? null,
        url: dominio && (x.url?.startsWith("http") ? x.url : `https://${dominio}`),
        dominio,
        telefono: telefonoDe(x.phone),
        calificacion: x.rating?.value ?? null,
        resenas: x.rating?.votes_count ?? 0,
      };
    })
    .filter((x) => x.dominio || x.telefono);
  return { negocios, costo: Number(tarea.cost) || 0 };
};

let actual: Mapas = enMaps;
export function usarMapas(fn: Mapas | null) {
  actual = fn ?? enMaps;
}
export const buscarEnMapas: Mapas = (que, ubicacion) => actual(que, ubicacion);
