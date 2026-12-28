import Image from "next/image";
import { Servicio } from "@/components/rutas/servicio";
import type { ConIdioma } from "@/lib/rutas/idioma";
import { enlaceWhatsapp } from "@/lib/whatsapp";

const TEXTO = {
  es: {
    titulo: "También lo hacemos a tu medida",
    texto:
      "¿No viste tu empresa ahí arriba, o necesitas algo distinto? Nos sentamos contigo a entender cómo trabajas y construimos lo que de verdad necesitas.",
    consultoria: {
      titulo: "Consultoría para organizar tu negocio",
      gancho: "Encontramos dónde se te van el tiempo y la plata.",
      texto: "Vamos paso a paso por tu día de trabajo, hablamos con tu equipo y te decimos qué cambiar.",
      incluye: [
        "Recibes un plan: qué cambiar primero, cuánto cuesta y cuánto tarda",
        "Dejamos claro quién hace qué, y cuándo",
        "A veces basta con organizarse mejor. No todo se arregla con un programa",
      ],
      claves:
        "consultoria asesoria consultor estrategia organizar ordenar procesos eficiencia plan diagnostico",
      alt: "Una mano anota sobre un informe impreso con gráficas",
    },
    web: {
      titulo: "Páginas web",
      gancho: "Que quien te visite entienda qué vendes y te escriba.",
      texto:
        "Tener una página no sirve de mucho si nadie te contacta. La hacemos para que te encuentren y te entiendan.",
      incluye: [
        "Cambias textos, fotos y precios tú, desde el celular",
        "Lista para que te encuentren en Google, en los idiomas que necesites",
        "Es tuya, con todas sus claves, y no nos pagas una cuota cada mes",
      ],
      claves: "pagina paginas web sitio landing google seo posicionamiento tienda internet clientes",
      alt: "Las páginas web de Cali Dev, ServiNomic y Seiricon Go, hechas por Cali Dev",
    },
    software: {
      titulo: "Aplicaciones y software a medida",
      gancho: "Tu empresa ya creció. ¿Tu Excel también?",
      texto: "Hacemos un programa a tu manera de trabajar. Reemplaza el cuaderno, el Excel y los papeles sueltos.",
      incluye: [
        "Clientes, agenda, equipo, pagos y reportes en un solo lugar",
        "Lo usas en el computador y en el celular",
        "Tu equipo ve lo mismo que tú, al mismo tiempo",
      ],
      claves:
        "aplicacion aplicaciones app apps software sistema programa medida crm erp excel cuaderno inventario agenda nomina celular",
      alt: "ServiNomic, un sistema construido por Cali Dev, con datos de demostración",
    },
    solas: {
      titulo: "Tareas que se hacen solas",
      gancho: "Si lo haces igual todos los días, seguramente se puede hacer solo.",
      texto:
        "Cuadrar pagos, pasar datos de un lado a otro, armar el reporte. Tu gente deja de hacerlo a mano.",
      incluye: [
        "Conectamos los programas que ya usas",
        "Se cometen menos errores al copiar datos",
        "Tu equipo se dedica a atender, vender y cumplir",
      ],
      claves:
        "automatizacion automatizaciones automatizar automatico repetir manual robot bot bots chatbot whatsapp inteligencia artificial ia reportes conectar integrar",
      tira: [
        ["Entra una reserva", "El cliente la pide en tu página"],
        ["Se asigna a alguien", "A quien está libre y más cerca"],
        ["Sale la ruta del día", "Al celular de cada persona"],
        ["Se hace la factura", "Con los datos de la reserva"],
        ["Informe del lunes", "Llega sin que nadie lo pida"],
      ],
    },
    mensaje: "Hola, vengo de calidev.dev y quiero hablar de mi proyecto.",
    boton: "Quiero hablar de mi proyecto",
  },
  en: {
    titulo: "We also build it around you",
    texto:
      "Didn't see your business up there, or need something different? We sit down with you to understand how you work, and we build what you really need.",
    consultoria: {
      titulo: "Consulting to organize your business",
      gancho: "We find where your time and money are going.",
      texto: "We go through your working day step by step, talk to your team and tell you what to change.",
      incluye: [
        "You get a plan: what to change first, what it costs and how long it takes",
        "We make it clear who does what, and when",
        "Sometimes getting better organized is enough. Not everything needs software",
      ],
      claves:
        "consulting consultancy consultant advice strategy organize organise process processes efficiency plan diagnosis",
      alt: "A hand takes notes on a printed report with charts",
    },
    web: {
      titulo: "Websites",
      gancho: "So visitors understand what you sell and write to you.",
      texto: "A website isn't much use if nobody contacts you. We build it so people find you and understand you.",
      incluye: [
        "You change texts, photos and prices yourself, from your phone",
        "Ready to be found on Google, in the languages you need",
        "It's yours, with all its passwords, and you don't pay us a monthly fee",
      ],
      claves: "website websites web page pages site landing google seo ranking show up appear found shop store online internet",
      alt: "The Cali Dev, ServiNomic and Seiricon Go websites, made by Cali Dev",
    },
    software: {
      titulo: "Custom apps and software",
      gancho: "Your business has grown. Has your Excel?",
      texto: "We build a program around the way you work. It replaces the notebook, the Excel file and the loose papers.",
      incluye: [
        "Clients, schedule, team, payments and reports in one place",
        "You use it on your computer and on your phone",
        "Your team sees what you see, at the same time",
      ],
      claves:
        "app apps application applications software system program custom crm erp excel spreadsheet notebook inventory schedule payroll mobile",
      alt: "ServiNomic, a system built by Cali Dev, with demo data",
    },
    solas: {
      titulo: "Tasks that do themselves",
      gancho: "If you do it the same way every day, it can probably do itself.",
      texto:
        "Matching payments, moving data from one place to another, putting the report together. Your people stop doing it by hand.",
      incluye: [
        "We connect the programs you already use",
        "Fewer mistakes when copying data",
        "Your team focuses on serving, selling and delivering",
      ],
      claves:
        "automation automations automate automatic automatically repeat repetitive manual robot bot bots chatbot whatsapp artificial intelligence ai reports connect integrate integration workflow workflows",
      tira: [
        ["A booking comes in", "The client makes it on your website"],
        ["It goes to someone", "Whoever is free and closest"],
        ["The day's route goes out", "To each person's phone"],
        ["The invoice is made", "With the booking details"],
        ["Monday's report", "Arrives without anyone asking"],
      ],
    },
    mensaje: "Hi, I found you on calidev.dev and I'd like to talk about my project.",
    boton: "I want to talk about my project",
  },
};

/** Lo que hacemos a medida. La vía de colores pasa por la estación de cada servicio. */
export function Servicios({ idioma }: ConIdioma) {
  const { titulo, texto, consultoria, web, software, solas, mensaje, boton } = TEXTO[idioma];
  return (
    <section className="servicios" id="servicios">
      <div className="servicios-cabeza" id="servicios-cabeza">
        <h2>{titulo}</h2>
        <p>{texto}</p>
      </div>
      <Servicio
        idioma={idioma}
        color="tinta"
        {...consultoria}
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
              aria-label={consultoria.alt}
            />
          </figure>
        }
      />
      <Servicio
        idioma={idioma}
        color="mandarina"
        {...web}
        figura={
          <figure className="web">
            <Image
              src={idioma === "en" ? "/rutas/web-paginas-en.webp" : "/rutas/web-paginas-3.webp"}
              width={1600}
              height={940}
              sizes="(max-width: 900px) 100vw, 650px"
              alt={web.alt}
            />
          </figure>
        }
      />
      <Servicio
        idioma={idioma}
        color="cobalto"
        {...software}
        figura={
          <figure>
            <Image
              src="/rutas/clientes.webp"
              width={1500}
              height={837}
              sizes="(max-width: 900px) 100vw, 650px"
              alt={software.alt}
            />
          </figure>
        }
      />
      <Servicio
        idioma={idioma}
        color="amarillo"
        {...solas}
        figura={
          <figure className="tira">
            <ol id="tira">
              {solas.tira.map(([paso, detalle]) => (
                <li key={paso}>
                  <b>{paso}</b>
                  <span>{detalle}</span>
                </li>
              ))}
            </ol>
          </figure>
        }
      />
      <p className="servicios-fin">
        <a className="boton boton-tinta" href={enlaceWhatsapp(mensaje)}>
          {boton}
        </a>
      </p>
    </section>
  );
}
