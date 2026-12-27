import Link from "next/link";

/** Botón fijo del celular; `pagina.ts` decide cuándo se ve. */
export function Flotante() {
  return (
    <Link className="boton boton-cobalto flotante" id="flotante" href="/agendar">Agendar llamada gratis</Link>
  );
}
