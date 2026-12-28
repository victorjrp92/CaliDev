import { Logros } from "@/components/rutas/logros";
import { Voz } from "@/components/rutas/voz";
import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    claves:
      "resultado resultados ejemplo ejemplos caso casos cliente clientes exito deisy limpiaexpress limpieza funciona prueba testimonio horas trabajo calcular",
    titulo: "Lo que dice Deisy, de LimpiaExpress",
    cita: "Cali Dev entendió que mi problema no era de ventas, era de tiempo y herramientas.",
    fecha: "Resultados a diciembre de 2026.",
  },
  en: {
    claves:
      "result results example examples case cases client clients success deisy limpiaexpress cleaning proof testimonial review hours",
    titulo: "What Deisy, from LimpiaExpress, says",
    cita: "Cali Dev understood that my problem wasn't sales, it was time and tools.",
    fecha: "Results as of December 2026. Her words, translated from Spanish.",
  },
};

/** Lo que dice Deisy, en una frase, y sus tres cifras. El botón de la portada baja aquí. */
export function Caso({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <section className="caso" id="caso">
      <div className="ancho" data-responde="" data-ancla="caso" data-claves={t.claves}>
        <h2>{t.titulo}</h2>
        <Voz foto="/rutas/deisy.webp" nombre="Deisy Moncayo" cargo="CEO, LimpiaExpress, Cali">
          {t.cita}
        </Voz>
        <Logros idioma={idioma} />
        <p className="caso-fecha">{t.fecha}</p>
      </div>
    </section>
  );
}
