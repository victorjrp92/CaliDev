import { herramienta } from "@/lib/social/composio";

/** Posición en Google, de Search Console por Composio. Los datos llegan con dos o tres días de retraso. */
export type FilaGoogle = { consulta: string; pagina: string; clics: number; impresiones: number; posicion: number };
type Consulta = (desde: string, hasta: string) => Promise<FilaGoogle[]>;

const real: Consulta = async (desde, hasta) => {
  const d = await herramienta("GOOGLE_SEARCH_CONSOLE_SEARCH_ANALYTICS_QUERY", {
    site_url: process.env.SEARCH_CONSOLE_SITIO || "sc-domain:calidev.dev",
    start_date: desde, end_date: hasta, dimensions: ["query", "page"], row_limit: 50, search_type: "web",
  });
  // Google no manda `rows` cuando no hubo ninguna búsqueda.
  const filas: unknown = d?.rows ?? d?.response_data?.rows ?? [];
  if (!Array.isArray(filas)) throw new Error("Search Console contestó algo que no se entiende");
  return filas.map((f) => ({
    consulta: String(f.keys?.[0] ?? ""), pagina: String(f.keys?.[1] ?? "").replace(/^https?:\/\/[^/]+/, "") || "/",
    clics: Number(f.clicks) || 0, impresiones: Number(f.impressions) || 0, posicion: Number(f.position) || 0,
  })).filter((f) => f.consulta);
};

let actual: Consulta = real;
/** Pone un Google falso en las pruebas; `null` vuelve al de verdad. */
export function usarGoogle(fn: Consulta | null) { actual = fn ?? real; }
export const posicionesGoogle: Consulta = (desde, hasta) => actual(desde, hasta);
