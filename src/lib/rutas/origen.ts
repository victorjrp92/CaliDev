import type { Idioma } from "@/lib/rutas/idioma";
import type { Mapa } from "@/lib/rutas/mapa";
import type { Sector } from "@/lib/rutas/sector";

/** Problema (por posición en `problemas.ts`) del que habla cada anuncio o correo. */
const CASOS = { tiempo: 0, plata: 1, excel: 2, clientes: 3, repetir: 4, empezar: 5 };

const TEXTO = {
  es: {
    titulares: {
      tiempo: "Tu empresa puede funcionar sin que estés en todo",
      plata: "Te ayudamos a saber cuánto te deja tu negocio",
      excel: "Toda tu empresa en un solo lugar, no en veinte Excel",
      clientes: "Que te encuentren y entiendan lo que vendes",
      repetir: "Deja de hacer a mano lo mismo todos los días",
      empezar: "Te decimos qué arreglar primero en tu empresa",
    },
    sub: "Te ayudamos a organizar mejor tu negocio y construimos la página, la aplicación o el sistema que necesites.",
    como: "Con Deisy encontramos en qué se le iba el tiempo. Hoy dirige a 33 personas y trabaja seis horas menos al día.",
  },
  en: {
    titulares: {
      tiempo: "Your company can run without you in the middle of everything",
      plata: "We help you see what your business really earns",
      excel: "Your whole company in one place, not in twenty Excel files",
      clientes: "Get found, and make people understand what you sell",
      repetir: "Stop doing the same thing by hand every day",
      empezar: "We tell you what to fix first in your company",
    },
    sub: "We help you organize your business better, and we build the website, app or system you need.",
    como: "With Deisy, we found where the time was going. Today she leads 33 people and works six hours less a day.",
  },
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
export function montarOrigen(idioma: Idioma, sector: Sector, mapa: Mapa): void {
  const suSector = pedido("sector");
  if (suSector) sector.elegir(suSector);
  const clave = pedido("caso");
  if (!Object.hasOwn(CASOS, clave)) return;
  const caso = clave as keyof typeof CASOS;
  const { titulares, sub, como } = TEXTO[idioma];
  escribir(".portada h1", titulares[caso]);
  escribir(".portada-sub", sub);
  escribir(".portada-como", como);
  mapa.elegir(CASOS[caso], true);
}
