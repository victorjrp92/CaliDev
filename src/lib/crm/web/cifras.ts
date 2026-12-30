import { sql } from "@/lib/db";
import { FUENTES, type Fuente } from "./fuente";
import type { Malo } from "./registro";

/** Una página vista, como queda en `crm_web_paginas`. */
export type Pagina = {
  visita: string; ruta: string; idioma: string | null; dispositivo: string; pais: string | null;
  fuente: string; detalle: string | null; inicio: string | Date; segundos: number;
  secciones: Record<string, number>; ultima: string | null; reservar: string | null; reserva: boolean; malos: Malo[];
};
/** Cuántas visitas tiene cada cosa, de mayor a menor. */
export type Conteo = { clave: string; visitas: number };
/** El medidor manda la etiqueta («img «Turnos»»); aquí se dice qué es. */
const COSAS: Record<string, string> = { img: "la imagen", picture: "la imagen", figure: "la imagen", svg: "el ícono", path: "el ícono" };
const enLlano = (que: string) => que.replace(/^[a-z][a-z0-9]*(?=$| «)/, (e) => COSAS[e] ?? (/^h[1-6]$/.test(e) ? "el título" : "el texto"));

export type Cifras = {
  visitas: number;
  /** Los cuatro pasos hasta reservar: cada uno cuenta visitas que también pasaron por los anteriores. */
  embudo: { visitas: number; clic: number; agenda: number; reserva: number };
  /** Llegaron derecho a la agenda, sin pasar por la página (el enlace de Instagram, por ejemplo). */
  directas: { visitas: number; reserva: number };
  fuentes: (Conteo & { reservas: number })[];
  detalles: Conteo[];
  /** Dónde se fue quien no reservó: página y sección. */
  salidas: { ruta: string; seccion: string | null; visitas: number }[];
  /** Segundos que se queda una visita, de media, en cada sección que llegó a ver. */
  secciones: { ruta: string; seccion: string; visitas: number; segundos: number }[];
  /** Desde dónde se oprime el botón de reservar. */
  botones: Conteo[];
  malos: { ruta: string; seccion: string | null; que: string; visitas: number; rabia: boolean }[];
  paginas: Conteo[]; dispositivos: Conteo[]; paises: Conteo[]; idiomas: Conteo[];
};

/** Cuenta visitas, no páginas: la misma persona recargando diez veces es una. */
function contar(pares: Iterable<[string | null, string]>): Conteo[] {
  const m = new Map<string, Set<string>>();
  for (const [clave, visita] of pares) if (clave) (m.get(clave) ?? m.set(clave, new Set()).get(clave)!).add(visita);
  return [...m].map(([clave, v]) => ({ clave, visitas: v.size })).sort((a, b) => b.visitas - a.visitas || a.clave.localeCompare(b.clave));
}

const AGENDA = "/agendar";
const partir = (clave: string) => clave.split("\n");

export function resumir(filas: Pagina[]): Cifras {
  const porVisita = new Map<string, Pagina[]>();
  for (const f of [...filas].sort((a, b) => +new Date(a.inicio) - +new Date(b.inicio))) {
    (porVisita.get(f.visita) ?? porVisita.set(f.visita, []).get(f.visita)!).push(f);
  }
  const embudo = { visitas: 0, clic: 0, agenda: 0, reserva: 0 };
  const directas = { visitas: 0, reserva: 0 };
  const fuentes = new Map<Fuente, { visitas: number; reservas: number }>();
  const salidas = new Map<string, number>();
  const detalles: [string | null, string][] = [];

  for (const [visita, p] of porVisita) {
    const entrada = p.find((x) => x.fuente !== "interno");
    const fuente = (entrada?.fuente ?? "directo") as Fuente;
    const reserva = p.some((x) => x.reserva);
    const f = fuentes.get(fuente) ?? { visitas: 0, reservas: 0 };
    fuentes.set(fuente, { visitas: f.visitas + 1, reservas: f.reservas + (reserva ? 1 : 0) });
    if (entrada?.detalle) detalles.push([`${FUENTES[fuente] ?? fuente}: ${entrada.detalle}`, visita]);
    if (p[0].ruta === AGENDA) {
      directas.visitas++;
      if (reserva) directas.reserva++;
    } else {
      embudo.visitas++;
      const abrio = p.some((x) => x.ruta === AGENDA);
      // El clic que abre la agenda puede perderse al cambiar de página; si la abrió después, hubo clic.
      if (abrio || p.some((x) => x.reservar)) embudo.clic++;
      if (abrio) embudo.agenda++;
      if (reserva) embudo.reserva++;
    }
    if (!reserva) {
      const u = p[p.length - 1];
      const clave = `${u.ruta}\n${u.ultima ?? ""}`;
      salidas.set(clave, (salidas.get(clave) ?? 0) + 1);
    }
  }

  const tiempos = new Map<string, { visitas: Set<string>; segundos: number }>();
  const malos = new Map<string, { visitas: Set<string>; rabia: boolean }>();
  for (const f of filas) {
    for (const [seccion, s] of Object.entries(f.secciones)) {
      if (s < 1) continue;
      const clave = `${f.ruta}\n${seccion}`;
      const t = tiempos.get(clave) ?? { visitas: new Set<string>(), segundos: 0 };
      t.visitas.add(f.visita);
      t.segundos += s;
      tiempos.set(clave, t);
    }
    for (const m of f.malos) {
      const clave = `${f.ruta}\n${m.seccion ?? ""}\n${m.que}`;
      const t = malos.get(clave) ?? { visitas: new Set<string>(), rabia: false };
      t.visitas.add(f.visita);
      t.rabia ||= m.rabia;
      malos.set(clave, t);
    }
  }

  return {
    visitas: porVisita.size, embudo, directas,
    fuentes: [...fuentes].map(([clave, v]) => ({ clave, ...v })).sort((a, b) => b.visitas - a.visitas),
    detalles: contar(detalles),
    salidas: [...salidas].map(([k, visitas]) => ({ ruta: partir(k)[0], seccion: partir(k)[1] || null, visitas })).sort((a, b) => b.visitas - a.visitas),
    secciones: [...tiempos].map(([k, t]) => ({ ruta: partir(k)[0], seccion: partir(k)[1], visitas: t.visitas.size, segundos: Math.round(t.segundos / t.visitas.size) }))
      .sort((a, b) => b.segundos - a.segundos),
    botones: contar(filas.map((f) => [f.reservar, f.visita])),
    malos: [...malos].map(([k, t]) => ({ ruta: partir(k)[0], seccion: partir(k)[1] || null, que: enLlano(partir(k)[2]), visitas: t.visitas.size, rabia: t.rabia }))
      .sort((a, b) => b.visitas - a.visitas || Number(b.rabia) - Number(a.rabia)),
    paginas: contar(filas.map((f) => [f.ruta, f.visita])),
    dispositivos: contar(filas.map((f) => [f.dispositivo, f.visita])),
    paises: contar(filas.map((f) => [f.pais, f.visita])),
    idiomas: contar(filas.map((f) => [f.idioma, f.visita])),
  };
}

/** shortcut: trae las páginas a memoria y cuenta aquí; pasar la cuenta a SQL si algún rango supera las 50.000. */
export async function cifrasEntre(desde: Date, hasta: Date): Promise<Cifras> {
  const r = await sql<Pagina>`
    SELECT visita, ruta, idioma, dispositivo, pais, fuente, detalle, inicio, segundos, secciones, ultima, reservar, reserva, malos
    FROM crm_web_paginas WHERE inicio >= ${desde.toISOString()} AND inicio < ${hasta.toISOString()}
    ORDER BY inicio LIMIT 50000`;
  return resumir(r.rows);
}
