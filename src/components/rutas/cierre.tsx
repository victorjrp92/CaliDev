import Link from "next/link";

/** Última invitación. Las vías de colores las dibuja `vias.ts`. */
export function Cierre() {
  return (
    <section className="cierre" id="contacto">
      <svg id="cierre-vias" aria-hidden="true" />
      <div className="ancho cierre-in">
        <h2>¿Qué quieres crear o mejorar?</h2>
        <p>
          En 30 minutos hablamos de <span id="cierre-negocio">tu negocio</span>, miramos tu problema principal y te
          contamos por dónde empezaríamos. Es gratis y hablas directamente con Karen o Victor.
        </p>
        <div className="acciones">
          <Link className="boton boton-tinta" id="cierre-boton" href="/agendar">Agendar llamada gratis</Link>
          <a className="enlace" href="mailto:info@calidev.dev">info@calidev.dev</a>
        </div>
      </div>
    </section>
  );
}
