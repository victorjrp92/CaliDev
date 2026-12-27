import { SeiriPasos } from "@/components/rutas/seiri-pasos";
import { Sistemas } from "@/components/rutas/sistemas";

/** Por qué la serie se llama así y los cuatro sistemas que la forman. */
export function Seiri() {
  return (
    <section className="seiri" id="seiri">
      <div
        className="seiri-panel"
        data-responde=""
        data-ancla="seiri"
        data-claves="seiri serie japones japonesa significa nombre"
      >
        <div className="seiri-que">
          <h2>¿Por qué Seiri? <span lang="ja">整理</span></h2>
          <p>
            Es una palabra japonesa. Quiere decir separar lo que sirve de lo que sobra, y así llamamos a nuestros
            sistemas.
          </p>
        </div>
        <p className="seiri-idea">A muchas empresas no las cansa lo que les falta. Las cansa lo que les sobra.</p>
        <SeiriPasos />
      </div>
      <div className="sistemas-cabeza">
        <h2 id="sistemas-titulo">¿Tu empresa es una de estas?</h2>
        <p>La serie Seiri tiene cuatro sistemas, cada uno para un tipo de empresa.</p>
      </div>
      <Sistemas />
      <p className="sistemas-nota">Las pantallas tienen datos de demostración.</p>
    </section>
  );
}
