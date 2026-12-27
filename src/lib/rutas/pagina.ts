import { porId } from "@/lib/rutas/dom";

/** Barra, menú del celular y botón fijo. */
export function montarPagina(signal: AbortSignal): void {
  const barra = porId("barra");
  const flotante = porId("flotante");
  const menu = porId<HTMLDetailsElement>("menu-movil");
  const cierre = porId("contacto");
  const rutas = porId("rutas");
  const cerrar = () => {
    menu.open = false;
  };

  function alDesplazar() {
    const alto = window.innerHeight;
    const r = rutas.getBoundingClientRect();
    // El botón fijo no estorba mientras se usa el selector ni cuando ya se ve el del cierre.
    const eligiendo = r.top < alto * 0.7 && r.bottom > alto * 0.6;
    const enElCierre = cierre.getBoundingClientRect().top <= alto * 0.7;
    barra.classList.toggle("baja", window.scrollY > 8);
    flotante.classList.toggle("visible", window.scrollY > alto * 0.8 && !eligiendo && !enElCierre);
  }

  window.addEventListener("scroll", alDesplazar, { passive: true, signal });
  alDesplazar();
  menu.addEventListener("click", (e) => e.target instanceof Element && e.target.closest("a") && cerrar(), { signal });
  document.addEventListener("keydown", (e) => e.key === "Escape" && cerrar(), { signal });
  document.addEventListener("pointerdown", (e) => !menu.contains(e.target as Node) && cerrar(), { signal });
}
