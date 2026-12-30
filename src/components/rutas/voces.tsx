import { Voz } from "@/components/rutas/voz";
import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    nadia:
      "No solo hizo la página sino que me ayudó con estrategias para mi negocio y cómo organizarme mejor.",
    nadiaCargo: "Colourful Fiesta, Sídney",
    laura:
      "Nos ayudaron a diseñar una estrategia de producto para predecir qué anuncios iban a funcionar antes de gastar el presupuesto. El producto mostró tanto potencial que terminamos siendo adquiridos.",
    lauraCargo: "CEO de Cubiko, empresa comprada por Dropi",
  },
  en: {
    nadia:
      "It wasn't just the website: I also got help with strategies for my business and with getting better organized.",
    nadiaCargo: "Colourful Fiesta, Sydney",
    laura:
      "They helped us design a product strategy to predict which ads would work before spending the budget. The product showed so much potential that we ended up being acquired.",
    lauraCargo: "CEO of Cubiko, a company bought by Dropi",
  },
};

/** Los otros dos testimonios; el de Deisy va dentro del caso. */
export function Voces({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <section className="voces ancho" id="voces">
      <Voz foto="/rutas/nadia.webp" nombre="Nadia" cargo={t.nadiaCargo}>
        {t.nadia}
      </Voz>
      <Voz foto="/rutas/laura.webp" nombre="Laura Sánchez" cargo={t.lauraCargo}>
        {t.laura}
      </Voz>
    </section>
  );
}
