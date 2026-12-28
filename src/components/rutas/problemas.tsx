import type { ConIdioma } from "@/lib/rutas/idioma";
import { CON_SISTEMA_A_MEDIDA, PROBLEMAS } from "@/lib/rutas/problemas";
import { SECTORES } from "@/lib/rutas/sectores";
import { enlaceWhatsapp } from "@/lib/whatsapp";

const TEXTO = {
  es: {
    titulo: "Cuéntanos dos cosas y te decimos por dónde empezar",
    empresa: "¿Qué tipo de empresa tienes?",
    dolor: "Seamos honestos: ¿cuál de estas te pasa?",
    hoy: "Lo que pasa hoy",
    luego: "Lo que cambia",
    nota: "La primera llamada es gratis.",
    mensaje: "Hola, vengo de calidev.dev. Lo que más nos frena hoy:",
  },
  en: {
    titulo: "Tell us two things and we'll tell you where to start",
    empresa: "What kind of business do you have?",
    dolor: "Let's be honest: which of these happens to you?",
    hoy: "What happens today",
    luego: "What changes",
    nota: "The first call is free.",
    mensaje: "Hi, I found you on calidev.dev. What slows us down the most today:",
  },
};

/** Dos preguntas y la ruta que las responde. `sector.ts` y `mapa.ts` la mantienen al día. */
export function Problemas({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  const problemas = PROBLEMAS[idioma];
  // Lo que se ve antes de tocar nada: el primer problema, sin tipo de empresa.
  const inicial = problemas[0];
  return (
    <section className="rutas" id="rutas">
      <div className="rutas-cabeza">
        <h2>{t.titulo}</h2>
      </div>
      <h3 className="rutas-pregunta" id="pregunta-sector">{t.empresa}</h3>
      <div className="sectores" role="group" aria-labelledby="pregunta-sector">
        {Object.entries(SECTORES[idioma]).map(([clave, { etiqueta, detalle }]) => (
          <button key={clave} type="button" className="sector" data-sector={clave} aria-pressed="false">
            <b>{etiqueta}</b>
            <span>{detalle}</span>
          </button>
        ))}
      </div>
      <h3 className="rutas-pregunta" id="pregunta-dolor">{t.dolor}</h3>
      <div className="dolores" role="group" aria-labelledby="pregunta-dolor">
        {problemas.map(({ dolor }, i) => (
          <button key={dolor} type="button" className="dolor" aria-pressed={i === 0}>
            {dolor}
          </button>
        ))}
      </div>
      <div className="mapa" id="mapa" data-color={inicial.color} aria-live="polite">
        <svg className="mapa-trazo" id="mapa-trazo" aria-hidden="true" />
        <div className="mapa-hoy">
          <div className="nudo" id="nudo" />
          <h3>{t.hoy}</h3>
          <p id="mapa-hoy">{inicial.hoy}</p>
        </div>
        <div className="mapa-luego">
          <ol className="paradas" id="paradas">
            {inicial.paradas.map((parada) => (
              <li key={parada}><i /><b>{parada}</b></li>
            ))}
          </ol>
          <h3>{t.luego}</h3>
          <p id="mapa-luego">{inicial.luego}</p>
          <p className="mapa-con" id="mapa-con">{CON_SISTEMA_A_MEDIDA[idioma]}</p>
          <a
            className="boton boton-cobalto"
            id="mapa-enlace"
            href={enlaceWhatsapp(`${t.mensaje} ${inicial.wa}.`)}
          >
            {inicial.boton}
          </a>
          <p className="mapa-nota">{t.nota}</p>
        </div>
      </div>
    </section>
  );
}
