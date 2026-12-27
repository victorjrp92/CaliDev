import Link from "next/link";

/** Titular, la prueba en una frase y el video. `origen.ts` cambia el titular según de dónde llega la visita. */
export function Portada() {
  return (
    <section className="portada ancho" id="inicio">
      <p className="portada-que">Consultoría y software a medida</p>
      <h1>
        <span>¿Cómo haces crecer una empresa</span>
        <span className="portada-azul">trabajando cada vez&nbsp;menos?</span>
      </h1>
      <div className="portada-cuerpo">
        <div className="portada-lado">
          <p className="portada-sub">
            Deisy pasó de dirigir a <b>10</b> personas a dirigir a <b>33</b>. Hoy termina su jornada
            seis&nbsp;horas&nbsp;antes.
          </p>
          <p className="portada-como">¿En qué se le iba todo ese tiempo?</p>
          <a className="boton boton-cobalto" href="#caso">
            Descubre lo que encontramos <span aria-hidden="true">→</span>
          </a>
          <Link className="enlace" href="/agendar">Agendar llamada gratis</Link>
        </div>
        <div className="portada-video" id="portada-video">
          <video
            autoPlay
            muted
            loop
            playsInline
            poster="/hero/poster.jpg"
            aria-label="Un equipo trabaja alrededor de una mesa al atardecer, con las montañas de Cali al fondo"
          >
            <source src="/hero/loop.mp4" type="video/mp4" />
          </video>
        </div>
      </div>
    </section>
  );
}
