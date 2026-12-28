import { alCambiarTamano, alCargarLetra, esMovil, porId, sinMovimiento, todos } from "@/lib/rutas/dom";
import { linea, trazo, type Punto } from "@/lib/rutas/metro";

/** Una vía por servicio, en el orden en que aparecen. */
const COLORES = ["--tinta", "--mandarina", "--cobalto", "--amarillo"];

type Tren = { trazo: SVGPathElement; largo: number };

/** Las cuatro líneas salen del video, bajan por el margen y cada una llega a su servicio. */
export function montarVias(signal: AbortSignal): void {
  const caja = porId("trazado");
  const dibujo = porId<SVGSVGElement>("vias");
  const video = porId("portada-video");
  const cabeza = porId("servicios-cabeza");
  const estaciones = todos(".servicio .est");
  const cierre = porId("contacto");
  const dibujoFinal = porId<SVGSVGElement>("cierre-vias");
  const boton = porId("cierre-boton");
  const estilo = getComputedStyle(caja);
  const colores = COLORES.map((nombre) => estilo.getPropertyValue(nombre).trim());
  let trenes: Tren[] = [];
  let inicio = 0;

  function dibujar() {
    dibujo.replaceChildren();
    const C = caja.getBoundingClientRect();
    const movil = esMovil();
    const grosor = movil ? 5 : 14;
    const separa = movil ? 4 : 9;
    dibujo.setAttribute("width", String(C.width));
    dibujo.setAttribute("height", String(C.height));
    inicio = movil
      ? cabeza.getBoundingClientRect().bottom - C.top + 22
      : video.getBoundingClientRect().bottom - C.top - 16;
    trenes = estaciones.map((estacion, i) => {
      const e = estacion.getBoundingClientRect();
      const ex = e.left - C.left + e.width / 2;
      const ey = e.top - C.top + e.height / 2;
      const x = grosor / 2 + (3 - i) * (grosor + separa);
      const codo = Math.min(ex - x, movil ? 12 : 30);
      const puntos: Punto[] = [[x, inicio], [x, ey - codo], [x + codo, ey], [ex, ey]];
      const d = linea(puntos, movil ? 6 : 16);
      const via = trazo(dibujo, d, colores[i], grosor, movil ? { "stroke-linecap": "round" } : {});
      const largo = via.getTotalLength();
      const tren = trazo(dibujo, d, "#fff", movil ? 2 : 5, {
        "stroke-linecap": "round",
        "stroke-dasharray": `${movil ? 12 : 30} ${largo}`,
      });
      return { trazo: tren, largo };
    });
    mover();
    dibujarCierre(movil);
  }

  /** Los trenes bajan con el desplazamiento de la página. */
  function mover() {
    const y = window.innerHeight * 0.56 - caja.getBoundingClientRect().top;
    trenes.forEach((tren, i) => {
      const avance = Math.max(10, Math.min(tren.largo, y - inicio - i * 26));
      tren.trazo.setAttribute("stroke-dashoffset", String(-avance));
    });
  }

  function dibujarCierre(movil: boolean) {
    dibujoFinal.replaceChildren();
    const { left, width, height } = cierre.getBoundingClientRect();
    const grosor = movil ? 9 : 20;
    const separa = movil ? 6 : 12;
    const giro = movil ? width * 0.3 : Math.max(boton.getBoundingClientRect().right - left + 40, width * 0.46);
    const base = height - (movil ? 34 : 56);
    const sube = movil ? 92 : 150;
    [2, 1, 3, 0].forEach((color, i) => {
      const corre = i * (grosor + separa);
      const y = base - corre;
      const x = giro - corre * 0.41;
      const puntos: Punto[] = [[-20, y], [x, y], [x + sube, y - sube], [width + 20, y - sube]];
      trazo(dibujoFinal, linea(puntos, 40), colores[color], grosor);
    });
  }

  dibujar();
  alCambiarTamano(caja, dibujar, signal);
  alCargarLetra(dibujar, signal);
  if (sinMovimiento()) return;
  let pendiente = 0;
  const alDesplazar = () => {
    pendiente ||= requestAnimationFrame(() => {
      pendiente = 0;
      mover();
    });
  };
  window.addEventListener("scroll", alDesplazar, { passive: true, signal });
}
