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

/**
 * La página de inicio en español.
 *
 * `#trazado` envuelve de los resultados a los servicios porque las cuatro
 * líneas de color bajan por su margen: `vias.ts` las dibuja midiendo esa caja.
 */
export function Inicio() {
  return (
    <>
      <a className="salto" href="#contenido">
        Ir al contenido
      </a>
      <Barra />
      <main id="contenido">
        <Portada />
        <div className="trazado ancho" id="trazado">
          <svg className="vias" id="vias" aria-hidden="true" />
          <Resultados />
          <Problemas />
          <Seiri />
          <Servicios />
        </div>
        <Caso />
        <Voces />
        <Proceso />
        <Equipo />
        <Preguntas />
        <Herramientas />
        <Cierre />
      </main>
      <Pie />
      <Flotante />
      <Interaccion />
    </>
  );
}
