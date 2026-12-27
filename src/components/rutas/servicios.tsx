import Image from "next/image";
import { Servicio } from "@/components/rutas/servicio";
import { enlaceWhatsapp } from "@/lib/whatsapp";

/** Lo que hacemos a medida. La vía de colores pasa por la estación de cada servicio. */
export function Servicios() {
  return (
    <section className="servicios" id="servicios">
      <div className="servicios-cabeza" id="servicios-cabeza">
        <h2>También lo hacemos a tu medida</h2>
        <p>
          ¿No viste tu empresa ahí arriba, o necesitas algo distinto? Nos sentamos contigo a entender cómo trabajas
          y construimos lo que de verdad necesitas.
        </p>
      </div>
      <Servicio
        color="tinta"
        titulo="Consultoría para organizar tu negocio"
        gancho="Encontramos dónde se te van el tiempo y la plata."
        incluye={[
          "Recibes un plan: qué cambiar primero, cuánto cuesta y cuánto tarda",
          "Dejamos claro quién hace qué, y cuándo",
          "A veces basta con organizarse mejor. No todo se arregla con un programa",
        ]}
        claves="consultoria asesoria consultor estrategia organizar ordenar procesos eficiencia plan diagnostico"
        figura={
          <figure>
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              poster="/rutas/estrategia.jpg"
              src="/rutas/estrategia.mp4"
              aria-label="Una mano anota sobre un informe impreso con gráficas"
            />
          </figure>
        }
      >
        Vamos paso a paso por tu día de trabajo, hablamos con tu equipo y te decimos qué cambiar.
      </Servicio>
      <Servicio
        color="mandarina"
        titulo="Páginas web"
        gancho="Que quien te visite entienda qué vendes y te escriba."
        incluye={[
          "Cambias textos, fotos y precios tú, desde el celular",
          "Lista para que te encuentren en Google, en los idiomas que necesites",
          "Es tuya, con todas sus claves, y no nos pagas una cuota cada mes",
        ]}
        claves="pagina paginas web sitio landing google seo posicionamiento tienda internet clientes"
        figura={
          <figure className="web">
            <Image
              src="/rutas/web-paginas-3.webp"
              width={1600}
              height={940}
              sizes="(max-width: 900px) 100vw, 650px"
              alt="Las páginas web de Cali Dev, ServiNomic y Seiricon Go, hechas por Cali Dev"
            />
          </figure>
        }
      >
        Tener una página no sirve de mucho si nadie te contacta. La hacemos para que te encuentren y te entiendan.
      </Servicio>
      <Servicio
        color="cobalto"
        titulo="Aplicaciones y software a medida"
        gancho="Tu empresa ya creció. ¿Tu Excel también?"
        incluye={[
          "Clientes, agenda, equipo, pagos y reportes en un solo lugar",
          "Lo usas en el computador y en el celular",
          "Tu equipo ve lo mismo que tú, al mismo tiempo",
        ]}
        claves="aplicacion aplicaciones app apps software sistema programa medida crm erp excel cuaderno inventario agenda nomina celular"
        figura={
          <figure>
            <Image
              src="/rutas/clientes.webp"
              width={1500}
              height={837}
              sizes="(max-width: 900px) 100vw, 650px"
              alt="ServiNomic, un sistema construido por Cali Dev, con datos de demostración"
            />
          </figure>
        }
      >
        Hacemos un programa a tu manera de trabajar. Reemplaza el cuaderno, el Excel y los papeles sueltos.
      </Servicio>
      <Servicio
        color="amarillo"
        titulo="Tareas que se hacen solas"
        gancho="Si lo haces igual todos los días, seguramente se puede hacer solo."
        incluye={[
          "Conectamos los programas que ya usas",
          "Se cometen menos errores al copiar datos",
          "Tu equipo se dedica a atender, vender y cumplir",
        ]}
        claves="automatizacion automatizaciones automatizar automatico repetir manual robot bot bots chatbot whatsapp inteligencia artificial ia reportes conectar integrar"
        figura={
          <figure className="tira">
            <ol id="tira">
              <li>
                <b>Entra una reserva</b>
                <span>El cliente la pide en tu página</span>
              </li>
              <li>
                <b>Se asigna a alguien</b>
                <span>A quien está libre y más cerca</span>
              </li>
              <li>
                <b>Sale la ruta del día</b>
                <span>Al celular de cada persona</span>
              </li>
              <li>
                <b>Se hace la factura</b>
                <span>Con los datos de la reserva</span>
              </li>
              <li>
                <b>Informe del lunes</b>
                <span>Llega sin que nadie lo pida</span>
              </li>
            </ol>
          </figure>
        }
      >
        Cuadrar pagos, pasar datos de un lado a otro, armar el reporte. Tu gente deja de hacerlo a mano.
      </Servicio>
      <p className="servicios-fin">
        <a
          className="boton boton-tinta"
          href={enlaceWhatsapp("Hola, vengo de calidev.dev y quiero hablar de mi proyecto.")}
        >
          Quiero hablar de mi proyecto
        </a>
      </p>
    </section>
  );
}
