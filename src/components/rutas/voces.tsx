import { Voz } from "@/components/rutas/voz";

/** Los otros dos testimonios; el de Deisy va dentro del caso. */
export function Voces() {
  return (
    <section className="voces ancho">
      <Voz foto="/rutas/nadia.webp" nombre="Nadia" cargo="Colourful Fiesta, Sídney">
        No solo hizo la página sino que me ayudó con estrategias para mi negocio y cómo organizarme mejor.
      </Voz>
      <Voz foto="/rutas/laura.webp" nombre="Laura Sánchez" cargo="CEO de Cubiko, empresa comprada por Dropi">
        Nos ayudaron a diseñar una estrategia de producto para predecir qué anuncios iban a funcionar antes de gastar el presupuesto. El producto mostró tanto potencial que terminamos siendo adquiridos.
      </Voz>
    </section>
  );
}
