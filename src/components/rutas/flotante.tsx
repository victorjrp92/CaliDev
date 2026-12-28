import Link from "next/link";
import type { ConIdioma } from "@/lib/rutas/idioma";

/** Botón fijo del celular; `pagina.ts` decide cuándo se ve. */
export function Flotante({ idioma }: ConIdioma) {
  return (
    <Link className="boton boton-cobalto flotante" id="flotante" href="/agendar">
      {idioma === "es" ? "Agendar llamada gratis" : "Book a free call"}
    </Link>
  );
}
