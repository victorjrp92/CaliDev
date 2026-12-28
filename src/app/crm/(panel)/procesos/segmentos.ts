import { type Avance, PROCESOS } from "@/lib/crm/procesos";
import type { Segmento } from "../barra-seccion";

/** `/crm/procesos/…` conservando el filtro «solo lo mío». */
export function enlaceProceso(clave: string | null, o: { mias?: boolean; ver?: Avance | null; meta?: string | null; tarea?: number; nueva?: boolean } = {}): string {
  const q = new URLSearchParams();
  if (o.mias) q.set("mias", "1");
  if (o.ver) q.set("ver", o.ver);
  if (o.meta) q.set("meta", o.meta);
  if (o.tarea) q.set("tarea", String(o.tarea));
  if (o.nueva) q.set("nueva", "1");
  const s = q.toString();
  return `/crm/procesos${clave ? `/${clave}` : ""}${s ? `?${s}` : ""}`;
}

/** El submenú de la sección: el mapa, las metas del mes, su reporte y un tablero por proceso. */
export const segmentosProcesos = (activo: string | null, mias: boolean): Segmento[] => [
  { href: enlaceProceso(null, { mias }), etiqueta: "Mapa", activo: activo === null },
  { href: "/crm/procesos/metas", etiqueta: "Metas", activo: activo === "metas" },
  { href: "/crm/procesos/reporte", etiqueta: "Reporte", activo: activo === "reporte" },
  ...PROCESOS.map((p) => ({ href: enlaceProceso(p.clave, { mias }), etiqueta: p.nombre, activo: activo === p.clave })),
];
