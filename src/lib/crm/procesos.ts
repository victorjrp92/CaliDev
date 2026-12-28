/**
 * Los procesos de Calidev (28-dic-2026): Marketing, Desarrollo y
 * Administración se mueven con tareas, y cada uno tiene sus propias etapas.
 * Venta y Clientes también son procesos, pero su tablero ya existe y sale de
 * las oportunidades y los proyectos: aquí no se duplican (mapa.ts los suma).
 *
 * El proceso de una tarea es su `area`. La última etapa es el final: llegar a
 * ella cierra la tarea como hecha, y sacarla de ahí la reabre. Puro: lo usan
 * la base, la API y la UI.
 *
 * `limite`: días que aguanta una tarjeta en la etapa antes de verse atrasada;
 * null = no se atrasa (una idea puede esperar; lo terminado ya terminó).
 */
export type EtapaProceso = { clave: string; nombre: string; guia: string; limite: number | null };
export type Proceso = { clave: string; nombre: string; que: string; ejemplo: string; etapas: readonly EtapaProceso[] };

export const PROCESOS: readonly Proceso[] = [
  {
    clave: "marketing",
    nombre: "Marketing",
    que: "Contenido, campañas y redes: de la idea a lo publicado.",
    ejemplo: "Reel: tres errores al pagar nómina a mano",
    etapas: [
      { clave: "idea", nombre: "Idea", guia: "Anotarla con su objetivo. Aquí puede esperar.", limite: null },
      { clave: "guion", nombre: "Guion", guia: "Escribir el gancho, el texto y el llamado a la acción.", limite: 3 },
      { clave: "produccion", nombre: "Producción", guia: "Grabar o diseñar la pieza.", limite: 4 },
      { clave: "edicion", nombre: "Edición", guia: "Editar, revisar textos y aprobar.", limite: 3 },
      { clave: "programado", nombre: "Programado", guia: "Lista, con fecha de salida.", limite: 7 },
      { clave: "publicado", nombre: "Publicado", guia: "Ya salió. Se ve aquí 30 días.", limite: null },
    ],
  },
  {
    clave: "desarrollo",
    nombre: "Desarrollo",
    que: "Producto y código: de lo pedido a producción.",
    ejemplo: "ServiNomic: exportar la nómina en PDF",
    etapas: [
      { clave: "pendiente", nombre: "Pendiente", guia: "Lo pedido, sin empezar.", limite: null },
      { clave: "analisis", nombre: "Análisis", guia: "Definir qué se hace y cómo se sabe que quedó bien.", limite: 3 },
      { clave: "en_desarrollo", nombre: "En desarrollo", guia: "Construyéndose. Pocas a la vez.", limite: 7 },
      { clave: "pruebas", nombre: "Pruebas", guia: "Probarlo en computador y teléfono.", limite: 3 },
      { clave: "produccion", nombre: "En producción", guia: "Desplegado. Se ve aquí 30 días.", limite: null },
    ],
  },
  {
    clave: "administracion",
    nombre: "Administración",
    que: "Trámites, contabilidad, legal y lo interno de Calidev.",
    ejemplo: "Enviar los soportes del mes al contador",
    etapas: [
      { clave: "por_hacer", nombre: "Por hacer", guia: "Lo que toca, sin empezar.", limite: null },
      { clave: "en_curso", nombre: "En curso", guia: "Alguien lo está haciendo.", limite: 5 },
      { clave: "esperando", nombre: "Esperando a otros", guia: "Depende de un tercero: insistir cada semana.", limite: 7 },
      { clave: "hecho", nombre: "Hecho", guia: "Terminado. Se ve aquí 30 días.", limite: null },
    ],
  },
];

/** Con estos días sin cambiar de etapa, algo está quieto. */
export const DIAS_QUIETA = 7;
/** «Avisar en 3 días» de una tarea quieta. */
export const DIAS_POSPONER = 3;

/** Qué pasó con algo abierto en los últimos 7 días: cambió de etapa, es nuevo o no se ha movido. */
export type Avance = "avanzo" | "nueva" | "quieta";

export function avanceDe(creada: string | Date, cambio: string | Date | null | undefined, ahora = new Date()): Avance {
  const c = new Date(creada).getTime();
  const m = cambio ? new Date(cambio).getTime() : c;
  if (ahora.getTime() - Math.max(c, m) >= DIAS_QUIETA * 864e5) return "quieta";
  // Las oportunidades anotan su primera etapa un instante después de crearse: eso no es avanzar.
  return m - c > 5000 ? "avanzo" : "nueva";
}

/** Cuántos días se ve en el tablero lo que ya terminó. */
export const DIAS_TERMINADO = 30;

export const procesoDe = (area: string | null | undefined): Proceso | null => PROCESOS.find((p) => p.clave === area) ?? null;
export const etapaInicial = (p: Proceso) => p.etapas[0].clave;
export const etapaFinal = (p: Proceso) => p.etapas[p.etapas.length - 1].clave;

/** El área como se lee en pantalla: «administracion» → «Administración». */
export const nombreArea = (area: string) => procesoDe(area)?.nombre ?? area;
