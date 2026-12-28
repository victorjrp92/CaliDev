import { plata } from "./formato";
import type { Permiso } from "./permisos";

/**
 * Metas del mes (28-dic-2026): cómo se mide cada una, si va al ritmo y qué
 * hacer para llegar. Puro: lo usan la base, la API y la UI.
 *
 * Una medida «automática» sale de lo que el CRM ya registra; «manual» la
 * actualiza una persona. `sentido` maximo = la meta es no pasarse (0 en riesgo).
 */
export type Medida = {
  clave: string;
  nombre: string;
  /** Proceso al que pertenece; null = cualquiera. */
  proceso: string | null;
  uno: string;
  varios: string;
  sentido: "minimo" | "maximo";
  /** Permiso para ver el dato, además del de tareas. */
  permiso?: Permiso;
  /** Cada unidad de la meta es una tarea terminada de ese proceso. */
  porTarea?: string;
  pasos: readonly string[];
};

const PASOS_MANUAL = ["Definir las tres acciones que más mueven esta meta", "Revisar el avance y corregir lo que no funciona", "Último empujón antes de cerrar el mes"];

export const MEDIDAS: readonly Medida[] = [
  {
    clave: "cierres", nombre: "Cierres (oportunidades ganadas)", proceso: "ventas", uno: "cierre", varios: "cierres", sentido: "minimo", permiso: "ventas:leer",
    pasos: ["Enviar las propuestas que debemos", "Seguir la decisión de cada propuesta enviada", "Agendar llamada con los contactos nuevos", "Pedir un referido a los clientes activos"],
  },
  {
    clave: "propuestas", nombre: "Propuestas enviadas", proceso: "ventas", uno: "propuesta", varios: "propuestas", sentido: "minimo", permiso: "ventas:leer",
    pasos: ["Enviar la propuesta de cada 2.ª llamada hecha", "Agendar la 2.ª llamada con quien ya tuvo la 1.ª", "Preparar un caso parecido para cada propuesta"],
  },
  {
    clave: "cobrado", nombre: "Plata cobrada (COP)", proceso: "ventas", uno: "COP", varios: "COP", sentido: "minimo", permiso: "finanzas:leer",
    pasos: ["Recordar los cobros vencidos", "Emitir los cobros del mes", "Confirmar los pagos que faltan antes de cerrar el mes"],
  },
  { clave: "piezas", nombre: "Piezas publicadas", proceso: "marketing", uno: "pieza", varios: "piezas", sentido: "minimo", porTarea: "marketing", pasos: [] },
  { clave: "mejoras", nombre: "Mejoras en producción", proceso: "desarrollo", uno: "mejora", varios: "mejoras", sentido: "minimo", porTarea: "desarrollo", pasos: [] },
  { clave: "tramites", nombre: "Trámites terminados", proceso: "administracion", uno: "trámite", varios: "trámites", sentido: "minimo", porTarea: "administracion", pasos: [] },
  {
    clave: "en_riesgo", nombre: "Clientes en riesgo (no pasar de)", proceso: "clientes", uno: "cliente en riesgo", varios: "clientes en riesgo", sentido: "maximo", permiso: "proyectos:leer",
    pasos: ["Llamar a cada cliente en riesgo y anotar qué le estorba", "Acompañar el primer registro de quien no ha entrado", "Revisar el uso de todos los clientes"],
  },
  { clave: "manual", nombre: "Otra (la actualizo a mano)", proceso: null, uno: "", varios: "", sentido: "minimo", pasos: PASOS_MANUAL },
];

export const medidaDe = (clave: string) => MEDIDAS.find((m) => m.clave === clave) ?? null;
export const PROCESOS_META = [
  { clave: "marketing", nombre: "Marketing" },
  { clave: "ventas", nombre: "Ventas" },
  { clave: "desarrollo", nombre: "Desarrollo" },
  { clave: "clientes", nombre: "Clientes" },
  { clave: "administracion", nombre: "Administración" },
] as const;
export const RECORDATORIOS = [
  { dias: 7, nombre: "Cada semana" },
  { dias: 3, nombre: "Cada 3 días" },
  { dias: 1, nombre: "Cada día" },
  { dias: 0, nombre: "Sin recordatorios" },
] as const;

/** Punto de partida editable: un mes cargado con las metas sugeridas. */
export const METAS_EJEMPLO = [
  { nombre: "Cerrar 5 ventas", proceso: "ventas", medida: "cierres", objetivo: 5 },
  { nombre: "Publicar 12 piezas", proceso: "marketing", medida: "piezas", objetivo: 12 },
  { nombre: "Sacar 3 mejoras a producción", proceso: "desarrollo", medida: "mejoras", objetivo: 3 },
  { nombre: "Ningún cliente en riesgo", proceso: "clientes", medida: "en_riesgo", objetivo: 0 },
] as const;

/** Con cuántos días de anticipación se recuerda preparar el mes siguiente. */
export const DIAS_PREPARAR = 5;

export const MES_OK = /^\d{4}-(0[1-9]|1[0-2])$/;
export function mesMas(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}
/** «enero». */
export const nombreDelMes = (mes: string) => new Intl.DateTimeFormat("es-CO", { month: "long", timeZone: "UTC" }).format(new Date(`${mes}-01T12:00:00Z`));

export type EstadoMeta = "por_empezar" | "al_dia" | "atrasada" | "cumplida" | "no_cumplida";
export const NOMBRE_ESTADO: Record<EstadoMeta, { texto: string; tono?: string }> = {
  por_empezar: { texto: "Por empezar" },
  al_dia: { texto: "Al día", tono: "info" },
  atrasada: { texto: "Atrasada", tono: "peligro" },
  cumplida: { texto: "Cumplida", tono: "verde" },
  no_cumplida: { texto: "No se cumplió", tono: "alerta" },
};
export type Ritmo = { estado: EstadoMeta; faltan: number; indicacion: string };

const DIA = 864e5;
const dias = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DIA);
const plural = (n: number, u: string, v: string) => (n === 1 ? u : v);

type DatosMeta = { medida: string; unidad: string | null; objetivo: number };

/** «5 cierres», «$ 20.000.000», «0 clientes en riesgo». */
export function cantidad(m: DatosMeta, n: number): string {
  if (m.medida === "cobrado") return plata(n);
  const d = medidaDe(m.medida);
  const u = m.medida === "manual" ? (m.unidad ?? "") : plural(n, d?.uno ?? "", d?.varios ?? "");
  return `${n.toLocaleString("es-CO")} ${u}`.trim();
}

/** Cada cuánto toca avanzar para llegar: «1 cada 6 días», «2 por día» o la plata por semana. */
function paso(m: DatosMeta, faltan: number, quedan: number): string {
  if (m.medida === "cobrado") return quedan > 7 ? `${plata(Math.ceil((faltan / quedan) * 7))} por semana` : `${plata(Math.ceil(faltan / quedan))} por día`;
  const cada = Math.floor(quedan / faltan);
  return cada < 2 ? `${Math.ceil(faltan / quedan).toLocaleString("es-CO")} por día` : `1 cada ${cada} días`;
}

/** Cómo va la meta en el día `hoy` (AAAA-MM-DD, Colombia). `actual` null = no hay dato. */
export function ritmo(m: DatosMeta & { mes: string }, actual: number | null, hoy: string): Ritmo {
  const primero = `${m.mes}-01`;
  const siguiente = `${mesMas(m.mes, 1)}-01`;
  const total = dias(primero, siguiente);
  const maximo = medidaDe(m.medida)?.sentido === "maximo";
  const n = actual ?? 0;
  const faltan = maximo ? Math.max(0, n - m.objetivo) : Math.max(0, m.objetivo - n);
  const pasado = hoy >= siguiente;
  const futuro = hoy < primero;

  if (pasado) {
    if (actual === null) return { estado: "no_cumplida", faltan: 0, indicacion: "No quedó registrado cómo terminó." };
    return faltan === 0
      ? { estado: "cumplida", faltan, indicacion: `El mes cerró con ${cantidad(m, n)}.` }
      : { estado: "no_cumplida", faltan, indicacion: `El mes cerró con ${cantidad(m, n)}; la meta era ${cantidad(m, m.objetivo)}.` };
  }
  if (futuro) {
    const en = dias(hoy, primero);
    const cuando = en === 1 ? "Empieza mañana." : `Empieza en ${en} días.`;
    return { estado: "por_empezar", faltan, indicacion: maximo ? `${cuando} Hoy hay ${cantidad(m, n)}.` : `${cuando} Vas a necesitar ${paso(m, m.objetivo, total)}.` };
  }
  if (maximo) {
    return faltan === 0
      ? { estado: "al_dia", faltan, indicacion: `Hoy hay ${cantidad(m, n)}: sigue revisando el uso cada semana.` }
      : { estado: "atrasada", faltan, indicacion: `Hay ${cantidad(m, n)} y la meta es ${m.objetivo}. Llámalos esta semana.` };
  }
  if (faltan === 0) return { estado: "cumplida", faltan, indicacion: "Meta cumplida. Si queda mes, súbela o ayuda a otra." };
  const quedan = dias(hoy, siguiente); // contando hoy
  const esperado = Math.floor((m.objetivo * (total - quedan)) / total);
  return {
    estado: n < esperado ? "atrasada" : "al_dia",
    faltan,
    indicacion: `${plural(faltan, "Falta", "Faltan")} ${cantidad(m, faltan)} en ${quedan} ${plural(quedan, "día", "días")}: ${paso(m, faltan, quedan)}.`,
  };
}

export type PasoPlan = { titulo: string; vence: string };

/**
 * Las tareas que faltan para llegar, con fechas repartidas en lo que queda del
 * mes. Si cada unidad es una tarea (piezas, mejoras), propone las que aún no
 * existen; si no, los pasos de la medida que no se hayan creado.
 */
export function planDe(m: DatosMeta & { mes: string }, actual: number | null, tareas: { titulo: string; estado: string }[], hoy: string): PasoPlan[] {
  const d = medidaDe(m.medida);
  const fin = `${mesMas(m.mes, 1)}-01`;
  if (!d || hoy >= fin) return [];
  const inicio = hoy > `${m.mes}-01` ? hoy : `${m.mes}-01`;
  let titulos: string[];
  if (d.porTarea) {
    const listas = (actual ?? 0) + tareas.filter((t) => t.estado === "abierta").length;
    const n = Math.min(31, Math.max(0, Math.ceil(m.objetivo) - listas));
    const nombre = d.uno[0].toUpperCase() + d.uno.slice(1);
    titulos = Array.from({ length: n }, (_, i) => `${nombre} ${listas + i + 1} de ${m.objetivo}`);
  } else {
    if (d.sentido === "minimo" && (actual ?? 0) >= m.objetivo) return [];
    const ya = new Set(tareas.filter((t) => t.estado !== "cancelada").map((t) => t.titulo));
    titulos = d.pasos.filter((p) => !ya.has(p));
  }
  const quedan = dias(inicio, fin);
  return titulos.map((titulo, i) => ({
    titulo,
    vence: new Date(Date.parse(`${inicio}T00:00:00Z`) + Math.min(quedan - 1, Math.floor(((i + 1) * quedan) / titulos.length) - 1) * DIA).toISOString().slice(0, 10),
  })).map((p) => (p.vence < inicio ? { ...p, vence: inicio } : p));
}
