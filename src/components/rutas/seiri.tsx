import { SeiriPasos } from "@/components/rutas/seiri-pasos";
import { Sistemas } from "@/components/rutas/sistemas";
import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    claves: "seiri serie japones japonesa significa nombre",
    porque: "¿Por qué Seiri?",
    que: "Es una palabra japonesa. Quiere decir separar lo que sirve de lo que sobra, y así llamamos a nuestros sistemas.",
    idea: "A muchas empresas no las cansa lo que les falta. Las cansa lo que les sobra.",
    cuales: "¿Tu empresa es una de estas?",
    serie: "La serie Seiri tiene cuatro sistemas, cada uno para un tipo de empresa.",
    nota: "Las pantallas tienen datos de demostración.",
  },
  en: {
    claves: "seiri series japanese means meaning name",
    porque: "Why Seiri?",
    que: "It's a Japanese word. It means separating what's useful from what isn't, and it's the name we give our systems.",
    idea: "Many companies aren't worn out by what's missing. They're worn out by what's in the way.",
    cuales: "Is your business one of these?",
    serie: "The Seiri series has four systems, each one for a type of business.",
    nota: "The screens show demo data and are in Spanish.",
  },
};

/** Por qué la serie se llama así y los cuatro sistemas que la forman. */
export function Seiri({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <section className="seiri" id="seiri">
      <div
        className="seiri-panel"
        data-responde=""
        data-ancla="seiri"
        data-claves={t.claves}
      >
        <div className="seiri-que">
          <h2>{t.porque} <span lang="ja">整理</span></h2>
          <p>{t.que}</p>
        </div>
        <p className="seiri-idea">{t.idea}</p>
        <SeiriPasos idioma={idioma} />
      </div>
      <div className="sistemas-cabeza">
        <h2 id="sistemas-titulo">{t.cuales}</h2>
        <p>{t.serie}</p>
      </div>
      <Sistemas idioma={idioma} />
      <p className="sistemas-nota">{t.nota}</p>
    </section>
  );
}
