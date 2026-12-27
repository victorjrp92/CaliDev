import { JsonLd } from "@/components/json-ld";
import { Barra } from "@/components/rutas/barra";
import { Caso } from "@/components/rutas/caso";
import { Cierre } from "@/components/rutas/cierre";
import { Equipo } from "@/components/rutas/equipo";
import { Flotante } from "@/components/rutas/flotante";
import { Herramientas } from "@/components/rutas/herramientas";
import { Interaccion } from "@/components/rutas/interaccion";
import { Pie } from "@/components/rutas/pie";
import { Portada } from "@/components/rutas/portada";
import { Preguntas } from "@/components/rutas/preguntas";
import { Problemas } from "@/components/rutas/problemas";
import { Proceso } from "@/components/rutas/proceso";
import { Resultados } from "@/components/rutas/resultados";
import { Seiri } from "@/components/rutas/seiri";
import { Servicios } from "@/components/rutas/servicios";
import { Voces } from "@/components/rutas/voces";
import { FICHA_EMPRESA, fichaPreguntas } from "@/lib/rutas/datos-google";
import type { ConIdioma } from "@/lib/rutas/idioma";

/**
 * La página de inicio, en español o en inglés.
 *
 * `#trazado` envuelve de los resultados a los servicios porque las cuatro
 * líneas de color bajan por su margen: `vias.ts` las dibuja midiendo esa caja.
 */
export function Inicio({ idioma }: ConIdioma) {
  return (
    <>
      <JsonLd data={FICHA_EMPRESA} />
      <JsonLd data={fichaPreguntas(idioma)} />
      <a className="salto" href="#contenido">
        {idioma === "es" ? "Ir al contenido" : "Skip to content"}
      </a>
      <Barra idioma={idioma} />
      <main id="contenido">
        <Portada idioma={idioma} />
        <div className="trazado ancho" id="trazado">
          <svg className="vias" id="vias" aria-hidden="true" />
          <Resultados idioma={idioma} />
          <Problemas idioma={idioma} />
          <Seiri idioma={idioma} />
          <Servicios idioma={idioma} />
        </div>
        <Caso idioma={idioma} />
        <Voces idioma={idioma} />
        <Proceso idioma={idioma} />
        <Equipo idioma={idioma} />
        <Preguntas idioma={idioma} />
        <Herramientas idioma={idioma} />
        <Cierre idioma={idioma} />
      </main>
      <Pie idioma={idioma} />
      <Flotante idioma={idioma} />
      <Interaccion idioma={idioma} />
    </>
  );
}
