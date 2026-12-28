import Link from "next/link";
import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    que: "Consultoría y software a medida",
    titular: "¿Cómo haces crecer una empresa",
    azul: <>trabajando cada vez&nbsp;menos?</>,
    prueba: (
      <>
        Deisy pasó de dirigir a <b>10</b> personas a dirigir a <b>33</b>. Hoy termina su jornada
        seis&nbsp;horas&nbsp;antes.
      </>
    ),
    pregunta: "¿En qué se le iba todo ese tiempo?",
    boton: "Descubre lo que encontramos",
    agendar: "Agendar llamada gratis",
    video: "Un equipo trabaja alrededor de una mesa al atardecer, con las montañas de Cali al fondo",
  },
  en: {
    que: "Consulting and custom software",
    titular: "How do you grow a business",
    azul: <>while working less and&nbsp;less?</>,
    prueba: (
      <>
        Deisy went from leading <b>10</b> people to leading <b>33</b>. Today she finishes work
        six&nbsp;hours&nbsp;earlier.
      </>
    ),
    pregunta: "Where was all that time going?",
    boton: "See what we found",
    agendar: "Book a free call",
    video: "A team works around a table at sunset, with the mountains of Cali in the background",
  },
};

/** Titular, la prueba en una frase y el video. `origen.ts` cambia el titular según de dónde llega la visita. */
export function Portada({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <section className="portada ancho" id="inicio">
      <p className="portada-que">{t.que}</p>
      <h1>
        <span>{t.titular}</span>
        <span className="portada-azul">{t.azul}</span>
      </h1>
      <div className="portada-cuerpo">
        <div className="portada-lado">
          <p className="portada-sub">{t.prueba}</p>
          <p className="portada-como">{t.pregunta}</p>
          <a className="boton boton-cobalto" href="#caso">
            {t.boton} <span aria-hidden="true">→</span>
          </a>
          <Link className="enlace" href="/agendar">{t.agendar}</Link>
        </div>
        <div className="portada-video" id="portada-video">
          <video autoPlay muted loop playsInline poster="/hero/poster.jpg" aria-label={t.video}>
            <source src="/hero/loop.mp4" type="video/mp4" />
          </video>
        </div>
      </div>
    </section>
  );
}
