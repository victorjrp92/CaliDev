import { todos } from "@/lib/rutas/dom";

/** En el celular cada servicio muestra el gancho y pliega el detalle; en pantalla grande va abierto. */
export function montarServicios(signal: AbortSignal): void {
  const movil = window.matchMedia("(max-width: 900px)");
  const listas = todos<HTMLDetailsElement>(".incluye");
  const ajustar = () => {
    listas.forEach((lista) => {
      lista.open = !movil.matches;
    });
  };
  ajustar();
  movil.addEventListener("change", ajustar, { signal });
}
