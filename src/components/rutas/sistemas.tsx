import Image from "next/image";
import type { ClaveSector } from "@/lib/rutas/sectores";
import { enlaceWhatsapp } from "@/lib/whatsapp";

type Sistema = {
  sector: ClaveSector;
  nombre: string;
  /** Lo que va pegado al nombre cuando aún no se puede usar. */
  aviso?: string;
  para: string;
  texto: string;
  imagen: string;
  alt: string;
  enlace: string;
  boton: string;
  /** Palabras con las que el buscador de preguntas llega aquí. */
  claves: string;
};

const SISTEMAS: Sistema[] = [
  {
    sector: "servicios",
    nombre: "ServiNomic",
    para: "Para empresas de servicios",
    texto: "Los servicios del día, quién los atiende, tus clientes y los pagos del equipo.",
    imagen: "/rutas/servinomic.webp",
    alt: "Reporte de ingresos y gastos en ServiNomic",
    enlace: "/servinomic",
    boton: "Conoce ServiNomic",
    claves: "servinomic limpieza aseo mantenimiento jardineria nomina",
  },
  {
    sector: "constructora",
    nombre: "Seiricon",
    para: "Para constructoras",
    texto: "Cada avance de la obra llega con foto, lugar y hora. Tú lo apruebas o lo devuelves.",
    imagen: "/rutas/seiricon.webp",
    alt: "Avances de una obra por aprobar en Seiricon",
    enlace: "https://seiricon.com",
    boton: "Conoce Seiricon",
    claves: "seiricon constructora construccion obra obras remodelacion arquitecto contratista",
  },
  {
    sector: "legal",
    nombre: "SeiriLegal",
    para: "Para despachos legales",
    texto: "Las fechas, los documentos y los cobros de cada caso, con lo urgente arriba.",
    imagen: "/rutas/seirilegal.webp",
    alt: "Resumen del día de un despacho en SeiriLegal",
    enlace: enlaceWhatsapp("Hola, vengo de calidev.dev y quiero ver una demostración de SeiriLegal."),
    boton: "Pedir una demostración",
    claves: "seirilegal despacho legal legales abogado abogados juridico bufete expediente",
  },
  {
    sector: "hotel",
    nombre: "SeiriHost",
    aviso: "Próximamente",
    para: "Para hoteles",
    texto: "Las calificaciones de tus huéspedes, la ocupación y los números del hotel.",
    imagen: "/rutas/seirihost.webp",
    alt: "Ocupación de un hotel en SeiriHost",
    enlace: enlaceWhatsapp("Hola, vengo de calidev.dev y quiero ser de los primeros en usar SeiriHost."),
    boton: "Quiero ser de los primeros",
    claves: "seirihost hotel hoteles hostal huesped huespedes habitacion ocupacion",
  },
];

/** Los cuatro sistemas de la serie. `sector.ts` resalta el del tipo de empresa elegido. */
export function Sistemas() {
  return (
    <ul className="sistemas" id="sistemas">
      {SISTEMAS.map(({ sector, nombre, aviso, para, texto, imagen, alt, enlace, boton, claves }) => (
        <li
          key={sector}
          className="sistema"
          data-sector={sector}
          data-responde=""
          data-ancla="sistemas-titulo"
          data-claves={claves}
        >
          <Image src={imagen} width={640} height={427} sizes="(max-width: 900px) 104px, 280px" alt={alt} />
          <div>
            <h3>
              {nombre}
              {aviso && <> <small>{aviso}</small></>}
            </h3>
            <p className="gancho">{para}</p>
            <p>{texto}</p>
            <a className="enlace" href={enlace}>{boton}</a>
          </div>
        </li>
      ))}
    </ul>
  );
}
