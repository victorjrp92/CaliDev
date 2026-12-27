import { alCambiarTamano, alCargarLetra, esMovil, porId, sinMovimiento, todos } from "@/lib/rutas/dom";
import { linea, nudo, trazo, type Punto } from "@/lib/rutas/metro";
import { CON_SISTEMA_A_MEDIDA, PROBLEMAS } from "@/lib/rutas/problemas";
import type { Sector } from "@/lib/rutas/sector";
import type { TextosSector } from "@/lib/rutas/sectores";
import { enlaceWhatsapp } from "@/lib/whatsapp";

export type Mapa = {
  /** Muestra un problema por su posición. Con `sinMover` no anima ni desplaza la página. */
  elegir: (posicion: number, sinMover?: boolean) => void;
};

const GRIS_DEL_NUDO = "#8D9AC0";
/** Posición de los dos problemas que no se arreglan con un sistema. */
const NO_ME_CONOCEN = 3;
const NO_SE_QUE_ES = 5;

/** Con qué lo arreglaríamos: una página, la consultoría o el sistema de su sector. */
function conQue(posicion: number, textos?: TextosSector): string {
  if (posicion === NO_ME_CONOCEN) {
    return `Con una página web hecha para ${textos?.soy ? textos.negocio : "tu empresa"}.`;
  }
  if (posicion === NO_SE_QUE_ES) {
    return "Con nuestra consultoría. Primero entendemos; después construimos, si hace falta.";
  }
  if (!textos) return CON_SISTEMA_A_MEDIDA;
  return textos.con?.[posicion] ?? textos.sistema;
}

function parada(texto: string): HTMLLIElement {
  const li = document.createElement("li");
  const b = document.createElement("b");
  b.textContent = texto;
  li.append(document.createElement("i"), b);
  return li;
}

/** Selector de problemas: el nudo de hoy sale convertido en una línea con paradas. */
export function montarMapa(sector: Sector, signal: AbortSignal): Mapa {
  const mapa = porId("mapa");
  const dibujo = porId<SVGSVGElement>("mapa-trazo");
  const lista = porId("paradas");
  const hueco = porId("nudo");
  const hoy = porId("mapa-hoy");
  const luego = porId("mapa-luego");
  const con = porId("mapa-con");
  const enlace = porId<HTMLAnchorElement>("mapa-enlace");
  const botones = todos(".dolor");
  const quieto = sinMovimiento();
  const color = (nombre: string) => getComputedStyle(mapa).getPropertyValue(`--${nombre}`).trim();
  let actual = 0;
  let medida = "";

  const medir = () => {
    const { width, height } = mapa.getBoundingClientRect();
    return `${Math.round(width)}x${Math.round(height)}`;
  };

  /** Con offset y no con getBoundingClientRect: las paradas entran escaladas y saldría corrido. */
  function centro(punto: HTMLElement): Punto {
    let x = punto.offsetWidth / 2;
    let y = punto.offsetHeight / 2;
    for (let e: Element | null = punto; e instanceof HTMLElement && e !== mapa; e = e.offsetParent) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    return [x, y];
  }

  function dibujar(animar: boolean) {
    dibujo.replaceChildren();
    medida = medir();
    const caja = mapa.getBoundingClientRect();
    const n = hueco.getBoundingClientRect();
    const movil = esMovil();
    const grosor = movil ? 11 : 14;
    const paradas = [...lista.querySelectorAll("i")].map(centro);
    const primera = paradas[0];
    const ultima = paradas[paradas.length - 1];
    const enredo = { grosor, color: GRIS_DEL_NUDO, fondo: color("niebla"), semilla: actual };
    let puntos: Punto[];
    if (movil) {
      const sale: Punto = [primera[0], n.bottom - caja.top + 4];
      nudo(dibujo, { de: [caja.width + 10, 34], a: sale, ancho: 210, alto: 96, ...enredo });
      puntos = [sale, ultima];
    } else {
      const y = n.top - caja.top + 74;
      const sale: Punto = [n.right - caja.left - 6, y];
      nudo(dibujo, { de: [-10, y + 8], a: sale, ancho: 190, alto: 142, ...enredo });
      const baja = primera[1] - y;
      puntos = [sale, [sale[0] + 4, y], [sale[0] + 4 + baja, primera[1]], ultima];
    }
    const via = trazo(dibujo, linea(puntos, 18), color(PROBLEMAS[actual].color), grosor, { "stroke-linecap": "round" });
    if (!animar || quieto) return;
    const largo = via.getTotalLength();
    via.style.strokeDasharray = String(largo);
    via.animate([{ strokeDashoffset: largo }, { strokeDashoffset: 0 }], {
      duration: 1100,
      easing: "cubic-bezier(.45,0,.15,1)",
      fill: "backwards",
    });
    [...lista.children].forEach((li, i) =>
      li.animate([{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "none" }], {
        duration: 380,
        delay: 240 + i * 210,
        easing: "cubic-bezier(.16,1,.3,1)",
        fill: "backwards",
      }),
    );
  }

  function escribir() {
    const problema = PROBLEMAS[actual];
    const textos = sector.textos();
    hoy.textContent = textos?.hoy[actual] || problema.hoy;
    luego.textContent = textos?.luego[actual] || problema.luego;
    con.textContent = conQue(actual, textos);
    const quien = textos?.soy ? `Tengo ${textos.soy}. ` : "";
    enlace.href = enlaceWhatsapp(`Hola, vengo de calidev.dev. ${quien}Lo que más nos frena hoy: ${problema.wa}.`);
  }

  /** En el celular la respuesta queda debajo de los botones: se acerca si no se ve. */
  function acercar() {
    const y = mapa.getBoundingClientRect().top;
    if (!esMovil() || y <= window.innerHeight * 0.45) return;
    window.scrollTo({ top: window.scrollY + y - 150, behavior: quieto ? "auto" : "smooth" });
  }

  function elegir(posicion: number, sinMover = false) {
    actual = posicion;
    const problema = PROBLEMAS[posicion];
    botones.forEach((b, i) => b.setAttribute("aria-pressed", String(i === posicion)));
    mapa.dataset.color = problema.color;
    escribir();
    lista.replaceChildren(...problema.paradas.map(parada));
    enlace.textContent = problema.boton;
    dibujar(!sinMover);
    if (!sinMover) acercar();
  }

  botones.forEach((b, i) => b.addEventListener("click", () => elegir(i), { signal }));
  sector.alCambiar(() => {
    escribir();
    if (quieto) return;
    for (const texto of [hoy, luego, con]) {
      texto.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 320, easing: "ease-out" });
    }
  });
  dibujar(false);
  alCambiarTamano(mapa, () => medir() !== medida && dibujar(false), signal);
  alCargarLetra(() => dibujar(false), signal);
  return { elegir };
}
