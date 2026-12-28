import { porId, sinMovimiento } from "@/lib/rutas/dom";

/** Los tres dibujos arrancan revueltos y se ordenan al llegar a ellos. Solo el tren sigue andando. */
export function montarSeiri(signal: AbortSignal): void {
  if (sinMovimiento()) return;
  const observador = new IntersectionObserver(
    (entradas) => {
      for (const { target, isIntersecting } of entradas) {
        target.classList.toggle("a-la-vista", isIntersecting);
        if (isIntersecting) target.classList.remove("revuelto");
      }
    },
    { threshold: 0.6 },
  );
  for (const paso of porId("seiri-pasos").children) {
    paso.classList.add("revuelto");
    observador.observe(paso);
  }
  signal.addEventListener("abort", () => observador.disconnect());
}
