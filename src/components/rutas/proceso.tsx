import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    titulo: "No tienes que saber de tecnología",
    texto: "Con que conozcas tu negocio, podemos empezar.",
    pasos: [
      ["Nos conocemos", "Una llamada gratis de 30 minutos. Nos cuentas cómo trabajas y qué te está sacando canas."],
      ["Te damos un plan", "Qué cambiar primero, cuánto cuesta, cuánto tarda y qué debería mejorar."],
      ["Lo construimos contigo", "Cada una o dos semanas ves un avance, lo pruebas y nos dices qué corregir."],
      ["Tu equipo lo aprende", "Acompañamos a tu gente mientras aprende y revisamos si de verdad mejoró."],
    ],
    palabra: "Y si puedes resolverlo sin contratarnos, también te lo diremos.",
    tratos: [
      ["Lo hecho a tu medida es tuyo.", "Te entregamos todo, con sus claves. Si un día te vas, te lo llevas completo."],
      ["Pagas solo lo que necesitas.", "Si tu problema se arregla con algo sencillo, hacemos eso y listo."],
      ["Tu información está protegida.", "Cada persona de tu equipo ve solo lo que le toca."],
    ],
  },
  en: {
    titulo: "You don't need to know about technology",
    texto: "If you know your business, we can start.",
    pasos: [
      ["We get to know each other", "A free 30-minute call. You tell us how you work and what's giving you gray hairs."],
      ["We give you a plan", "What to change first, what it costs, how long it takes and what should improve."],
      ["We build it with you", "Every week or two you see progress, try it and tell us what to fix."],
      ["Your team learns it", "We stay with your people while they learn, and we check whether things really got better."],
    ],
    palabra: "And if you can solve it without hiring us, we'll tell you that too.",
    tratos: [
      ["What we build for you is yours.", "We hand over everything, passwords included. If you leave one day, you take it all with you."],
      ["You pay only for what you need.", "If something simple fixes your problem, we do that and we're done."],
      ["Your information is protected.", "Each person on your team sees only what concerns them."],
    ],
  },
};

/** Los cuatro pasos y lo que prometemos. */
export function Proceso({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <section className="proceso" id="proceso">
      <div className="ancho">
        <div className="proceso-cabeza">
          <h2>{t.titulo}</h2>
          <p>{t.texto}</p>
        </div>
        <ol className="pasos">
          {t.pasos.map(([titulo, texto], i) => (
            <li key={titulo}>
              <i>{i + 1}</i>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </li>
          ))}
        </ol>
        <p className="palabra">{t.palabra}</p>
        <div className="tratos">
          {t.tratos.map(([promesa, texto]) => (
            <p key={promesa}><b>{promesa}</b> {texto}</p>
          ))}
        </div>
      </div>
    </section>
  );
}
