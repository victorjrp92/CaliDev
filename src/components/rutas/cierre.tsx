import Link from "next/link";
import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    titulo: "¿Qué quieres crear o mejorar?",
    antes: "En 30 minutos hablamos de ",
    negocio: "tu negocio",
    despues:
      ", miramos tu problema principal y te contamos por dónde empezaríamos. Es gratis y hablas directamente con Karen o Victor.",
    boton: "Agendar llamada gratis",
  },
  en: {
    titulo: "What do you want to build or improve?",
    antes: "In 30 minutes we talk about ",
    negocio: "your business",
    despues:
      ", look at your main problem and tell you where we would start. It's free, and you speak directly with Karen or Victor.",
    boton: "Book a free call",
  },
};

/** Última invitación. Las vías de colores las dibuja `vias.ts`. */
export function Cierre({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <section className="cierre" id="contacto">
      <svg id="cierre-vias" aria-hidden="true" />
      <div className="ancho cierre-in">
        <h2>{t.titulo}</h2>
        <p>
          {t.antes}
          <span id="cierre-negocio">{t.negocio}</span>
          {t.despues}
        </p>
        <div className="acciones">
          <Link className="boton boton-tinta" id="cierre-boton" href="/agendar">{t.boton}</Link>
          <a className="enlace" href="mailto:info@calidev.dev">info@calidev.dev</a>
        </div>
      </div>
    </section>
  );
}
