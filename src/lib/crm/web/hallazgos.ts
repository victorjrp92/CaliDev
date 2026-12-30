import type { Cifras } from "./cifras";
import type { FilaGoogle } from "./google";

/**
 * Los hallazgos los calcula el código, no el modelo: así siempre son ciertos.
 * Van primero los que están más cerca de una venta; se quedan tres.
 */
export const MINIMO_VISITAS = 30;
export type PreguntaIA = { motor: string; pregunta: string; aparece: boolean; citados: string[] };

const veces = (n: number, uno: string, muchos: string) => `${n} ${n === 1 ? uno : muchos}`;
/** Las secciones de la página por su nombre, no por el que tienen en el código. */
const SECCIONES: Record<string, string> = {
  inicio: "Portada", rutas: "Qué te pasa hoy", caso: "Caso de clienta", resultados: "Cifras", herramientas: "Herramientas", seiri: "Qué es Seiri",
  servicios: "Servicios", proceso: "Cómo trabajamos", equipo: "Equipo", voces: "Testimonios", preguntas: "Preguntas", contacto: "Cierre con botón",
  "mas-articulos": "Más artículos", articulo: "El artículo", barra: "Menú", pie: "Pie de página", otro: "Otro lugar",
};
export const nombreSeccion = (clave: string) => SECCIONES[clave] ?? clave;
/** «en la sección «Portada» de /es»: como se lo dirías a alguien. */
export const lugar = (ruta: string, seccion: string | null) =>
  ruta === "/agendar"
    ? seccion === "datos" ? "en la agenda, con la hora ya elegida y sin mandar los datos" : "en la agenda, sin elegir hora"
    : seccion ? `en la sección «${nombreSeccion(seccion)}» de ${ruta}` : `en ${ruta}`;

export function hallar(c: Cifras, google: FilaGoogle[], ia: PreguntaIA[]): string[] {
  if (c.visitas < MINIMO_VISITAS) return [];
  const h: string[] = [];

  const abrieron = c.embudo.agenda + c.directas.visitas;
  const reservaron = c.embudo.reserva + c.directas.reserva;
  if (abrieron >= 5 && reservaron * 2 < abrieron) {
    h.push(`${abrieron} visitas abrieron la agenda y ${veces(reservaron, "reservó", "reservaron")}.`);
  } else if (c.embudo.visitas) {
    h.push(`De ${c.embudo.visitas} visitas a la página, ${veces(c.embudo.clic, "oprimió", "oprimieron")} el botón de reservar y ${veces(c.embudo.reserva, "reservó", "reservaron")}.`);
  }

  const malo = c.malos.find((m) => m.visitas >= 3);
  if (malo) h.push(`${malo.visitas} visitas tocaron ${malo.que} ${lugar(malo.ruta, malo.seccion)} ${malo.rabia ? "varias veces seguidas" : "y no pasó nada"}.`);

  const cerca = google.filter((g) => g.posicion >= 5 && g.posicion <= 20 && g.impresiones >= 10).sort((a, b) => b.impresiones - a.impresiones)[0];
  if (cerca) {
    h.push(`En Google, «${cerca.consulta}» sale en el puesto ${Math.round(cerca.posicion)}: la vieron ${cerca.impresiones} veces y ${veces(cerca.clics, "persona entró", "personas entraron")} a ${cerca.pagina}.`);
  }

  const sale = c.salidas[0];
  const seFueron = c.salidas.reduce((n, s) => n + s.visitas, 0);
  if (sale && sale.visitas >= 5) h.push(`De ${seFueron} visitas que no reservaron, ${sale.visitas} se fueron ${lugar(sale.ruta, sale.seccion)}.`);

  if (ia.length) {
    const si = ia.filter((x) => x.aparece).length;
    h.push(`Las IA nos nombraron en ${si} de ${ia.length} respuestas a preguntas de clientes.`);
  }
  return h.slice(0, 3);
}
