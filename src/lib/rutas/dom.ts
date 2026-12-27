/** Atajos del DOM que comparten los módulos que dan vida a la página. */

/** Busca una pieza por su id. Si falta, es que alguien cambió el marcado: mejor saberlo en las pruebas. */
export function porId<T extends Element = HTMLElement>(id: string): T {
  const pieza = document.getElementById(id);
  if (!pieza) throw new Error(`Falta #${id} en la página`);
  return pieza as unknown as T;
}

export function todos<T extends Element = HTMLElement>(selector: string): T[] {
  return [...document.querySelectorAll<T>(selector)];
}

/** El mismo corte que usan los estilos. */
export function esMovil(): boolean {
  return window.innerWidth <= 900;
}

/** La persona pidió menos movimiento en su equipo. */
export function sinMovimiento(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Observa el tamaño de una caja hasta que la página se desmonta. */
export function alCambiarTamano(caja: Element, hacer: () => void, signal: AbortSignal): void {
  const observador = new ResizeObserver(hacer);
  observador.observe(caja);
  signal.addEventListener("abort", () => observador.disconnect());
}

/** La letra cambia los anchos: lo dibujado se repasa cuando termina de cargar. */
export function alCargarLetra(hacer: () => void, signal: AbortSignal): void {
  void document.fonts.ready.then(() => {
    if (!signal.aborted) hacer();
  });
}
