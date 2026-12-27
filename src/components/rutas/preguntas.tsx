import { PREGUNTAS_FRECUENTES } from "@/lib/rutas/preguntas-frecuentes";

/** La primera general va abierta, para que se vea cómo responde la lista. */
const ABIERTA = PREGUNTAS_FRECUENTES.findIndex(({ sector }) => !sector);

/** Buscador sobre lo que ya dice la página (`preguntas.ts`) y las preguntas frecuentes. */
export function Preguntas() {
  return (
    <section className="saber ancho" id="preguntas">
      <div className="pregunta">
        <h2>Pregúntale a esta página</h2>
        <p>Escribe tu duda como se la dirías a un amigo. Buscamos la respuesta en lo que ya dice esta página.</p>
        <form id="pregunta-forma">
          <label htmlFor="pregunta-texto">Tu pregunta</label>
          <div className="pregunta-caja">
            <input
              id="pregunta-texto"
              name="pregunta"
              type="text"
              autoComplete="off"
              maxLength={160}
              enterKeyHint="search"
            />
            <button className="boton boton-cobalto" type="submit">Preguntar</button>
          </div>
        </form>
        <div className="ejemplos" id="pregunta-ejemplos" role="group" aria-label="Preguntas de ejemplo">
          <button type="button">¿Cuánto me vale?</button>
          <button type="button">¿Cuánto se demoran?</button>
          <button type="button">¿Y si me quiero ir?</button>
        </div>
        <div className="respuesta" id="respuesta" role="status" hidden />
      </div>
      <div>
        <h2 className="faq-titulo">Preguntas frecuentes</h2>
        <div className="faq">
          {PREGUNTAS_FRECUENTES.map(({ pregunta, respuesta, claves, sector }, i) => (
            <details
              key={pregunta}
              open={i === ABIERTA}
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
