import { CON_SISTEMA_A_MEDIDA, PROBLEMAS } from "@/lib/rutas/problemas";
import { SECTORES } from "@/lib/rutas/sectores";
import { enlaceWhatsapp } from "@/lib/whatsapp";

/** Lo que se ve antes de tocar nada: el primer problema, sin tipo de empresa. */
const INICIAL = PROBLEMAS[0];

/** Dos preguntas y la ruta que las responde. `sector.ts` y `mapa.ts` la mantienen al día. */
export function Problemas() {
  return (
    <section className="rutas" id="rutas">
      <div className="rutas-cabeza">
        <h2>Cuéntanos dos cosas y te decimos por dónde empezar</h2>
      </div>
      <h3 className="rutas-pregunta" id="pregunta-sector">¿Qué tipo de empresa tienes?</h3>
      <div className="sectores" role="group" aria-labelledby="pregunta-sector">
        {Object.entries(SECTORES).map(([clave, { etiqueta, detalle }]) => (
          <button key={clave} type="button" className="sector" data-sector={clave} aria-pressed="false">
            <b>{etiqueta}</b>
            <span>{detalle}</span>
          </button>
        ))}
      </div>
      <h3 className="rutas-pregunta" id="pregunta-dolor">Seamos honestos: ¿cuál de estas te pasa?</h3>
      <div className="dolores" role="group" aria-labelledby="pregunta-dolor">
        {PROBLEMAS.map(({ dolor }, i) => (
          <button key={dolor} type="button" className="dolor" aria-pressed={i === 0}>
            {dolor}
          </button>
        ))}
      </div>
      <div className="mapa" id="mapa" data-color={INICIAL.color} aria-live="polite">
        <svg className="mapa-trazo" id="mapa-trazo" aria-hidden="true" />
        <div className="mapa-hoy">
          <div className="nudo" id="nudo" />
          <h3>Lo que pasa hoy</h3>
          <p id="mapa-hoy">{INICIAL.hoy}</p>
        </div>
        <div className="mapa-luego">
          <ol className="paradas" id="paradas">
            {INICIAL.paradas.map((parada) => (
              <li key={parada}><i /><b>{parada}</b></li>
            ))}
          </ol>
          <h3>Lo que cambia</h3>
          <p id="mapa-luego">{INICIAL.luego}</p>
          <p className="mapa-con" id="mapa-con">{CON_SISTEMA_A_MEDIDA}</p>
          <a
            className="boton boton-cobalto"
            id="mapa-enlace"
            href={enlaceWhatsapp(`Hola, vengo de calidev.dev. Lo que más nos frena hoy: ${INICIAL.wa}.`)}
          >
            {INICIAL.boton}
          </a>
          <p className="mapa-nota">La primera llamada es gratis.</p>
        </div>
      </div>
    </section>
  );
}
