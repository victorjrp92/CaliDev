import type { Mapa } from "@/lib/rutas/mapa";
import type { Sector } from "@/lib/rutas/sector";

/** Titular y problema (por posición en `problemas.ts`) de cada anuncio o correo. */
const CASOS: Record<string, { titular: string; problema: number }> = {
  tiempo: { titular: "Tu empresa puede funcionar sin que estés en todo", problema: 0 },
  plata: { titular: "Te ayudamos a saber cuánto te deja tu negocio", problema: 1 },
  excel: { titular: "Toda tu empresa en un solo lugar, no en veinte Excel", problema: 2 },
  clientes: { titular: "Que te encuentren y entiendan lo que vendes", problema: 3 },
  repetir: { titular: "Deja de hacer a mano lo mismo todos los días", problema: 4 },
  empezar: { titular: "Te decimos qué arreglar primero en tu empresa", problema: 5 },
};

function escribir(selector: string, texto: string) {
  const pieza = document.querySelector(selector);
  if (pieza) pieza.textContent = texto;
}

/** Lo que pide el enlace: `?caso=plata` o, si la herramienta no admite parámetros, `#caso-plata`. */
function pedido(nombre: "caso" | "sector"): string {
  const enParametros = new URLSearchParams(window.location.search).get(nombre);
  const prefijo = `#${nombre}-`;
  const { hash } = window.location;
  return enParametros ?? (hash.startsWith(prefijo) ? hash.slice(prefijo.length) : "");
}

/** La página se adapta a de dónde llega la visita: `/es?caso=plata` y `/es?sector=hotel`. */
export function montarOrigen(sector: Sector, mapa: Mapa): void {
  const suSector = pedido("sector");
  if (suSector) sector.elegir(suSector);
  const clave = pedido("caso");
  if (!Object.hasOwn(CASOS, clave)) return;
  const { titular, problema } = CASOS[clave];
  escribir(".portada h1", titular);
  escribir(
    ".portada-sub",
    "Te ayudamos a organizar mejor tu negocio y construimos la página, la aplicación o el sistema que necesites.",
  );
  escribir(
    ".portada-como",
    "Con Deisy encontramos en qué se le iba el tiempo. Hoy dirige a 33 personas y trabaja seis horas menos al día.",
  );
  mapa.elegir(problema, true);
}
