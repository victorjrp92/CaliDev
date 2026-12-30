import { createHash, randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import { SITIO } from "@/lib/sitio";
import { diaColombia } from "../agenda";
import { dispositivoDe, esRobot, fuenteDe } from "./fuente";

/**
 * Guarda lo que manda el medidor (`src/components/medidor.tsx`).
 *
 * Una visita es una persona en un día. Para unir sus páginas sin dejar nada en
 * su dispositivo se calcula una huella con la IP, el navegador y una sal que
 * cambia cada día; la IP no se guarda y la sal de ayer se borra, así que la
 * huella no se puede deshacer ni une dos días.
 * shortcut: dos personas con la misma red y el mismo navegador cuentan como una; medir por sesión si algún día entran por oficinas grandes.
 */
export type Malo = { que: string; seccion: string | null; rabia: boolean };
export type Envio = {
  id: string;
  ruta: string;
  referente: string;
  busqueda: string;
  segundos: number;
  scroll: number;
  secciones: Record<string, number>;
  ultima: string | null;
  reservar: string | null;
  reserva: boolean;
  malos: Malo[];
};
export type Cabeceras = { ip: string; navegador: string; idioma: string; pais: string | null; host: string };

const MAX_PAGINAS = 100;
const RUTA = /^\/(es|en|de|agendar)(\/[a-z0-9\-/]*)?$/;
const ZONA = /^[a-z0-9-]{1,40}$/;

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const zona = (v: unknown) => (typeof v === "string" && ZONA.test(v) ? v : null);
const entre = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(Math.max(v, 0), max) : 0);

/** Lo escribe cualquiera desde internet: lo que no tiene la forma esperada se descarta entero o se recorta. */
export function leerEnvio(b: unknown): Envio | null {
  if (!b || typeof b !== "object") return null;
  const x = b as Record<string, unknown>;
  const id = texto(x.id, 40);
  const ruta = texto(x.ruta, 200).replace(/(.)\/$/, "$1");
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) || !RUTA.test(ruta)) return null;
  const secciones = x.secciones && typeof x.secciones === "object" && !Array.isArray(x.secciones) ? Object.entries(x.secciones) : [];
  return {
    id,
    ruta,
    referente: texto(x.referente, 500),
    busqueda: texto(x.busqueda, 500),
    segundos: Math.round(entre(x.segundos, 14_400)),
    scroll: entre(x.scroll, 1),
    secciones: Object.fromEntries(secciones.filter(([k]) => zona(k)).slice(0, 25).map(([k, v]) => [k, Math.round(entre(v, 14_400))])),
    ultima: zona(x.ultima),
    reservar: zona(x.reservar),
    reserva: x.reserva === true,
    malos: (Array.isArray(x.malos) ? x.malos : []).slice(0, 20)
      .map((m) => ({ que: texto(m?.que, 80), seccion: zona(m?.seccion), rabia: m?.rabia === true }))
      .filter((m) => m.que),
  };
}

/** La sal de hoy; al crearla se borran las anteriores. */
async function salDe(dia: string): Promise<string> {
  const hay = await sql<{ sal: string }>`SELECT sal FROM crm_web_sal WHERE dia = ${dia}`;
  if (hay.rows[0]) return hay.rows[0].sal;
  const r = await sql<{ sal: string }>`
    INSERT INTO crm_web_sal (dia, sal) VALUES (${dia}, ${randomBytes(32).toString("hex")})
    ON CONFLICT (dia) DO UPDATE SET sal = crm_web_sal.sal RETURNING sal`;
  await borrarSales(dia);
  return r.rows[0].sal;
}

/** También la llama el agente diario, por si un día no entra nadie. */
export const borrarSales = (hoy: string) => sql`DELETE FROM crm_web_sal WHERE dia < ${hoy}`;

/** Devuelve si contó la página. Los totales vienen acumulados: un envío perdido o repetido no daña la cuenta. */
export async function registrarPagina(e: Envio, c: Cabeceras, ahora = new Date()): Promise<boolean> {
  if (esRobot(c.navegador)) return false;
  const sal = await salDe(diaColombia(null, ahora).dia);
  const visita = createHash("sha256").update(`${sal}|${c.ip}|${c.navegador}`).digest("hex").slice(0, 32);
  const propios = [new URL(SITIO).hostname, c.host.split(":")[0]].map((h) => h.toLowerCase().replace(/^www\./, ""));
  const f = fuenteDe(e.referente, e.busqueda, propios);
  const idioma = /^[a-z]{2}/i.exec(c.idioma)?.[0].toLowerCase() ?? null;
  const r = await sql`
    INSERT INTO crm_web_paginas AS p (id, visita, ruta, idioma, dispositivo, pais, fuente, detalle, inicio, segundos, scroll, secciones, ultima, reservar, reserva, malos)
    SELECT ${e.id}, ${visita}, ${e.ruta}, ${idioma}, ${dispositivoDe(c.navegador)}, ${c.pais}, ${f?.fuente ?? "interno"}, ${f?.detalle ?? null},
      ${ahora.toISOString()}, ${e.segundos}, ${e.scroll}, ${JSON.stringify(e.secciones)}::jsonb, ${e.ultima}, ${e.reservar}, ${e.reserva}, ${JSON.stringify(e.malos)}::jsonb
    WHERE (SELECT COUNT(*) FROM crm_web_paginas WHERE visita = ${visita} AND id <> ${e.id}) < ${MAX_PAGINAS}
    ON CONFLICT (id) DO UPDATE SET
      segundos = GREATEST(p.segundos, EXCLUDED.segundos),
      scroll = GREATEST(p.scroll, EXCLUDED.scroll),
      secciones = CASE WHEN EXCLUDED.segundos >= p.segundos THEN EXCLUDED.secciones ELSE p.secciones END,
      ultima = CASE WHEN EXCLUDED.segundos >= p.segundos THEN COALESCE(EXCLUDED.ultima, p.ultima) ELSE p.ultima END,
      reservar = COALESCE(p.reservar, EXCLUDED.reservar),
      reserva = p.reserva OR EXCLUDED.reserva,
      malos = CASE WHEN jsonb_array_length(EXCLUDED.malos) >= jsonb_array_length(p.malos) THEN EXCLUDED.malos ELSE p.malos END`;
  return Boolean(r.rowCount);
}
