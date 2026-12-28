import { porId, todos } from "@/lib/rutas/dom";
import type { Idioma } from "@/lib/rutas/idioma";
import { SECTORES, type ClaveSector, type TextosSector } from "@/lib/rutas/sectores";
import { enlaceWhatsapp } from "@/lib/whatsapp";

export type Sector = {
  /** Los textos del tipo de empresa elegido, si ya eligió uno. */
  textos: () => TextosSector | undefined;
  elegir: (clave: string) => void;
  alCambiar: (hacer: () => void) => void;
};

/** Con lo que se presenta en el mensaje: «Tengo una constructora». */
const TENGO: Record<Idioma, string> = { es: "Tengo", en: "I run" };

function paso([nombre, detalle]: [string, string]): HTMLLIElement {
  const li = document.createElement("li");
  const b = document.createElement("b");
  const span = document.createElement("span");
  b.textContent = nombre;
  span.textContent = detalle;
  li.append(b, span);
  return li;
}

/**
 * La persona dice qué tipo de empresa tiene y la página habla de esa empresa.
 * Si vuelve a tocar el mismo botón, se quita.
 */
export function montarSector(idioma: Idioma, signal: AbortSignal): Sector {
  const sectores = SECTORES[idioma];
  const botones = todos(".sector");
  const lista = porId("sistemas");
  const sistemas = todos(".sistema");
  const preguntasPropias = todos(".faq [data-sector]");
  const tira = porId("tira");
  const tiraInicial = [...tira.children];
  const titulo = porId("sistemas-titulo");
  const tituloInicial = titulo.textContent;
  const cierre = porId("cierre-negocio");
  const cierreInicial = cierre.textContent;
  // Los de cada sistema ya dicen de cuál se trata, y el del mapa lo escribe `mapa.ts`.
  const enlaces = todos<HTMLAnchorElement>('a[href^="https://wa.me/"][href*="?text="]:not(#mapa-enlace)')
    .filter((a) => !a.closest(".sistema"))
    .map((a) => ({ a, texto: new URL(a.href).searchParams.get("text") ?? "" }));
  const avisar: (() => void)[] = [];
  let actual: ClaveSector | "" = "";
  const textos = () => (actual ? sectores[actual] : undefined);

  function elegir(clave: string) {
    actual = Object.hasOwn(sectores, clave) ? (clave as ClaveSector) : "";
    const t = textos();
    const esSuyo = (pieza: HTMLElement) => pieza.dataset.sector === actual;
    botones.forEach((b) => b.setAttribute("aria-pressed", String(esSuyo(b))));
    titulo.textContent = t ? t.titulo : tituloInicial;
    // El sistema de su sector pasa al primer lugar; los demás conservan el orden.
    lista.append(...sistemas.filter(esSuyo), ...sistemas.filter((s) => !esSuyo(s)));
    sistemas.forEach((s) => s.classList.toggle("suyo", esSuyo(s)));
    tira.replaceChildren(...(t?.tira ? t.tira.map(paso) : tiraInicial));
    preguntasPropias.forEach((p) => {
      p.hidden = !esSuyo(p);
    });
    cierre.textContent = t ? t.negocio : cierreInicial;
    enlaces.forEach(({ a, texto }) => {
      a.href = enlaceWhatsapp(t?.soy ? `${texto} ${TENGO[idioma]} ${t.soy}.` : texto);
    });
    avisar.forEach((hacer) => hacer());
  }

  botones.forEach((b) => {
    const clave = b.dataset.sector ?? "";
    b.addEventListener("click", () => elegir(clave === actual ? "" : clave), { signal });
  });
  // Deja los textos como estaban: el siguiente montaje los toma como los iniciales.
  signal.addEventListener("abort", () => elegir(""));
  return { textos, elegir, alCambiar: (hacer) => void avisar.push(hacer) };
}
