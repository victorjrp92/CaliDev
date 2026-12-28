import type { ConIdioma } from "@/lib/rutas/idioma";
import { PREGUNTAS_FRECUENTES } from "@/lib/rutas/preguntas-frecuentes";

const TEXTO = {
  es: {
    titulo: "Pregúntale a esta página",
    texto: "Escribe tu duda como se la dirías a un amigo. Buscamos la respuesta en lo que ya dice esta página.",
    etiqueta: "Tu pregunta",
    boton: "Preguntar",
    ejemplosAria: "Preguntas de ejemplo",
    ejemplos: ["¿Cuánto me vale?", "¿Cuánto se demoran?", "¿Y si me quiero ir?"],
    frecuentes: "Preguntas frecuentes",
  },
  en: {
    titulo: "Ask this page",
    texto: "Write your question the way you'd ask a friend. We look for the answer in what this page already says.",
    etiqueta: "Your question",
    boton: "Ask",
    ejemplosAria: "Example questions",
    ejemplos: ["How much does it cost?", "How long does it take?", "What if I want to leave?"],
    frecuentes: "Frequently asked questions",
  },
};

/** Buscador sobre lo que ya dice la página (`preguntas.ts`) y las preguntas frecuentes. */
export function Preguntas({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  const frecuentes = PREGUNTAS_FRECUENTES[idioma];
  // La primera general va abierta, para que se vea cómo responde la lista.
  const abierta = frecuentes.findIndex(({ sector }) => !sector);
  return (
    <section className="saber ancho" id="preguntas">
      <div className="pregunta">
        <h2>{t.titulo}</h2>
        <p>{t.texto}</p>
        <form id="pregunta-forma">
          <label htmlFor="pregunta-texto">{t.etiqueta}</label>
          <div className="pregunta-caja">
            <input
              id="pregunta-texto"
              name="pregunta"
              type="text"
              autoComplete="off"
              maxLength={160}
              enterKeyHint="search"
            />
            <button className="boton boton-cobalto" type="submit">{t.boton}</button>
          </div>
        </form>
        <div className="ejemplos" id="pregunta-ejemplos" role="group" aria-label={t.ejemplosAria}>
          {t.ejemplos.map((ejemplo) => (
            <button key={ejemplo} type="button">{ejemplo}</button>
          ))}
        </div>
        <div className="respuesta" id="respuesta" role="status" hidden />
      </div>
      <div>
        <h2 className="faq-titulo">{t.frecuentes}</h2>
        <div className="faq">
          {frecuentes.map(({ pregunta, respuesta, claves, sector }, i) => (
            <details
              key={pregunta}
              open={i === abierta}
              hidden={Boolean(sector)}
              data-sector={sector}
              data-responde=""
              data-claves={claves}
            >
              <summary>{pregunta}</summary>
              <p>{respuesta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
