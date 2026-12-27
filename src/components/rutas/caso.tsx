import { Logros } from "@/components/rutas/logros";
import { Voz } from "@/components/rutas/voz";

/** Lo que dice Deisy, en una frase, y sus tres cifras. El botón de la portada baja aquí. */
export function Caso() {
  return (
    <section className="caso" id="caso">
      <div
        className="ancho"
        data-responde=""
        data-ancla="caso"
        data-claves="resultado resultados ejemplo ejemplos caso casos cliente clientes exito deisy limpiaexpress limpieza funciona prueba testimonio horas trabajo calcular"
      >
        <h2>Lo que dice Deisy, de LimpiaExpress</h2>
        <Voz foto="/rutas/deisy.webp" nombre="Deisy Moncayo" cargo="CEO, LimpiaExpress, Cali">
          Cali Dev entendió que mi problema no era de ventas, era de tiempo y herramientas.
        </Voz>
        <Logros />
        <p className="caso-fecha">Resultados a diciembre de 2026.</p>
      </div>
    </section>
  );
}
