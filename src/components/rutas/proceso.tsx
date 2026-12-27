/** Los cuatro pasos y lo que prometemos. */
export function Proceso() {
  return (
    <section className="proceso" id="proceso">
      <div className="ancho">
        <div className="proceso-cabeza">
          <h2>No tienes que saber de tecnología</h2>
          <p>Con que conozcas tu negocio, podemos empezar.</p>
        </div>
        <ol className="pasos">
          <li>
            <i>1</i>
            <h3>Nos conocemos</h3>
            <p>Una llamada gratis de 30 minutos. Nos cuentas cómo trabajas y qué te está sacando canas.</p>
          </li>
          <li>
            <i>2</i>
            <h3>Te damos un plan</h3>
            <p>Qué cambiar primero, cuánto cuesta, cuánto tarda y qué debería mejorar.</p>
          </li>
          <li>
            <i>3</i>
            <h3>Lo construimos contigo</h3>
            <p>Cada una o dos semanas ves un avance, lo pruebas y nos dices qué corregir.</p>
          </li>
          <li>
            <i>4</i>
            <h3>Tu equipo lo aprende</h3>
            <p>Acompañamos a tu gente mientras aprende y revisamos si de verdad mejoró.</p>
          </li>
        </ol>
        <p className="palabra">Y si puedes resolverlo sin contratarnos, también te lo diremos.</p>
        <div className="tratos">
          <p>
            <b>Lo hecho a tu medida es tuyo.</b> Te entregamos todo, con sus claves. Si un día te vas, te lo llevas
            completo.
          </p>
          <p><b>Pagas solo lo que necesitas.</b> Si tu problema se arregla con algo sencillo, hacemos eso y listo.</p>
          <p><b>Tu información está protegida.</b> Cada persona de tu equipo ve solo lo que le toca.</p>
        </div>
      </div>
    </section>
  );
}
