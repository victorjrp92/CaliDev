import Image from "next/image";
import type { ConIdioma, Idioma } from "@/lib/rutas/idioma";
import type { ClaveSector } from "@/lib/rutas/sectores";
import { enlaceWhatsapp } from "@/lib/whatsapp";

type Textos = {
  /** Lo que va pegado al nombre cuando aún no se puede usar. */
  aviso?: string;
  para: string;
  texto: string;
  alt: string;
  enlace: string;
  boton: string;
  /** Palabras con las que el buscador de preguntas llega aquí. */
  claves: string;
};

type Sistema = Record<Idioma, Textos> & { sector: ClaveSector; nombre: string; imagen: string };

const SISTEMAS: Sistema[] = [
  {
    sector: "servicios",
    nombre: "ServiNomic",
    imagen: "/rutas/servinomic.webp",
    es: {
      para: "Para empresas de servicios",
      texto: "Los servicios del día, quién los atiende, tus clientes y los pagos del equipo.",
      alt: "Reporte de ingresos y gastos en ServiNomic",
      enlace: "/servinomic",
      boton: "Conoce ServiNomic",
      claves: "servinomic limpieza aseo mantenimiento jardineria nomina",
    },
    en: {
      para: "For service companies",
      texto: "The day's jobs, who is doing them, your clients and your team's pay.",
      alt: "Income and expense report in ServiNomic",
      enlace: "/servinomic",
      boton: "See ServiNomic",
      claves: "servinomic cleaning maintenance gardening landscaping payroll",
    },
  },
  {
    sector: "constructora",
    nombre: "Seiricon",
    imagen: "/rutas/seiricon.webp",
    es: {
      para: "Para constructoras",
      texto: "Cada avance de la obra llega con foto, lugar y hora. Tú lo apruebas o lo devuelves.",
      alt: "Avances de una obra por aprobar en Seiricon",
      enlace: "https://seiricon.com",
      boton: "Conoce Seiricon",
      claves: "seiricon constructora construccion obra obras remodelacion arquitecto contratista",
    },
    en: {
      para: "For construction companies",
      texto: "Every step of the build arrives with a photo, the place and the time. You approve it or send it back.",
      alt: "Progress on a building site waiting for approval in Seiricon",
      enlace: "https://seiricon.com",
      boton: "See Seiricon",
      claves: "seiricon construction builder builders building site renovation architect contractor",
    },
  },
  {
    sector: "legal",
    nombre: "SeiriLegal",
    imagen: "/rutas/seirilegal.webp",
    es: {
      para: "Para despachos legales",
      texto: "Las fechas, los documentos y los cobros de cada caso, con lo urgente arriba.",
      alt: "Resumen del día de un despacho en SeiriLegal",
      enlace: enlaceWhatsapp("Hola, vengo de calidev.dev y quiero ver una demostración de SeiriLegal."),
      boton: "Pedir una demostración",
      claves: "seirilegal despacho legal legales abogado abogados juridico bufete expediente",
    },
    en: {
      para: "For law firms",
      texto: "The dates, documents and payments of each case, with the urgent things on top.",
      alt: "A law firm's day at a glance in SeiriLegal",
      enlace: enlaceWhatsapp("Hi, I found you on calidev.dev and I'd like to see a demo of SeiriLegal."),
      boton: "Ask for a demo",
      claves: "seirilegal law firm legal lawyer lawyers attorney attorneys solicitor",
    },
  },
  {
    sector: "hotel",
    nombre: "SeiriHost",
    imagen: "/rutas/seirihost.webp",
    es: {
      aviso: "Próximamente",
      para: "Para hoteles",
      texto: "Las calificaciones de tus huéspedes, la ocupación y los números del hotel.",
      alt: "Ocupación de un hotel en SeiriHost",
      enlace: enlaceWhatsapp("Hola, vengo de calidev.dev y quiero ser de los primeros en usar SeiriHost."),
      boton: "Quiero ser de los primeros",
      claves: "seirihost hotel hoteles hostal huesped huespedes habitacion ocupacion",
    },
    en: {
      aviso: "Coming soon",
      para: "For hotels",
      texto: "Your guests' ratings, your occupancy and the hotel's numbers.",
      alt: "A hotel's occupancy in SeiriHost",
      enlace: enlaceWhatsapp("Hi, I found you on calidev.dev and I'd like to be one of the first to use SeiriHost."),
      boton: "I want to be one of the first",
      claves: "seirihost hotel hotels hostel guest guests room rooms occupancy",
    },
  },
];

/** Los cuatro sistemas de la serie. `sector.ts` resalta el del tipo de empresa elegido. */
export function Sistemas({ idioma }: ConIdioma) {
  return (
    <ul className="sistemas" id="sistemas">
      {SISTEMAS.map(({ sector, nombre, imagen, [idioma]: t }) => (
        <li
          key={sector}
          className="sistema"
          data-sector={sector}
          data-responde=""
          data-ancla="sistemas-titulo"
          data-claves={t.claves}
        >
          <Image src={imagen} width={640} height={427} sizes="(max-width: 900px) 104px, 280px" alt={t.alt} />
          <div>
            <h3>
              {nombre}
              {t.aviso && <> <small>{t.aviso}</small></>}
            </h3>
            <p className="gancho">{t.para}</p>
            <p>{t.texto}</p>
            <a className="enlace" href={t.enlace}>{t.boton}</a>
          </div>
        </li>
      ))}
    </ul>
  );
}
