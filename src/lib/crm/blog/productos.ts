import { enlaceWhatsapp } from "@/lib/whatsapp";

/**
 * De qué escribe el agente del blog para vender cada producto: a quién le habla,
 * con qué palabras se empieza a buscar en Google y con qué párrafo cierra.
 *
 * El modelo escribe el artículo, que tiene que servir solo; quién lo hizo y qué
 * vende va en `cierre`, con texto fijo, para que no pueda inventar funciones,
 * cifras ni clientes.
 */
export type ProductoBlog = {
  nombre: string;
  lector: string;
  trato: "tú" | "usted";
  /** Código de lugar de Google Ads: 2170 Colombia, 2724 España. */
  lugar: number;
  semillas: readonly string[];
  categoria: string;
  cierre: string;
};

export const PRODUCTOS_BLOG = {
  servinomic: {
    nombre: "ServiNomic",
    lector: "la dueña o el dueño de una empresa pequeña que manda personal a trabajar por turnos: limpieza, mantenimiento, cuidado o vigilancia",
    trato: "tú",
    lugar: 2170,
    semillas: ["cuadro de turnos", "control de asistencia de personal", "control de horas trabajadas", "control de horas extras", "horarios de empleados", "control horario"],
    categoria: "Turnos y personal",
    cierre:
      "Cuando el papel y Excel ya no alcanzan, está ServiNomic. Lo hicimos en Cali Dev para eso: los servicios del día, quién los atiende, tus clientes y los pagos del equipo, en un solo lugar. [Mira cómo funciona ServiNomic](/servinomic).",
  },
  seiricon: {
    nombre: "Seiricon",
    lector: "quien dirige una constructora pequeña o una empresa de remodelación con varias obras a la vez",
    trato: "tú",
    lugar: 2170,
    semillas: ["bitacora de obra", "control de obra", "presupuesto de obra", "avance de obra", "programa de obra", "residente de obra", "software de construccion"],
    categoria: "Obras",
    cierre:
      "Si llevas varias obras y no puedes estar en todas, mira Seiricon. Lo hicimos en Cali Dev para eso: cada avance llega con foto, lugar y hora, y tú lo apruebas o lo devuelves. [Conoce Seiricon](https://seiricon.com).",
  },
  seirihost: {
    nombre: "SeiriHost",
    lector: "quien administra un hotel pequeño, de menos de 40 habitaciones",
    trato: "tú",
    lugar: 2170,
    semillas: ["administracion hotelera", "software hotelero", "check in hotel", "reservas de hotel directas", "motor de reservas", "channel manager", "comisiones de booking"],
    categoria: "Hoteles",
    cierre: `En Cali Dev estamos terminando SeiriHost, un sistema para hoteles pequeños que junta las calificaciones de tus huéspedes, la ocupación y los números del hotel. [Escríbenos si quieres ser de los primeros en usarlo](${enlaceWhatsapp("Hola, vengo de calidev.dev y quiero ser de los primeros en usar SeiriHost.")}).`,
  },
  seirilegal: {
    nombre: "SeiriLegal",
    lector: "el abogado o la abogada que dirige un despacho pequeño en España",
    trato: "usted",
    lugar: 2724,
    semillas: ["software para abogados", "gestion de despachos de abogados", "programa para abogados", "organizar expedientes", "control de plazos", "crm abogados", "inteligencia artificial para abogados"],
    categoria: "Despachos de abogados",
    cierre: `En Cali Dev desarrollamos SeiriLegal, un sistema para despachos que reúne las fechas, los documentos y los cobros de cada caso, con lo urgente en primer lugar. [Solicite una demostración](${enlaceWhatsapp("Hola, vengo de calidev.dev y quiero ver una demostración de SeiriLegal.")}).`,
  },
  calidev: {
    nombre: "Cali Dev",
    lector: "quien tiene una empresa pequeña y siente que todo pasa por sus manos",
    trato: "tú",
    lugar: 2170,
    semillas: ["automatizacion de procesos", "software a la medida", "como organizar una empresa pequeña", "digitalizar una empresa", "inteligencia artificial para empresas", "control de inventario en excel", "crm para pymes"],
    categoria: "Organizar la empresa",
    cierre:
      "En Cali Dev primero entendemos cómo funciona tu empresa y después construimos la herramienta que le falta. [Agenda una llamada de 30 minutos](/agendar) y cuéntanos en qué se te va el tiempo.",
  },
} as const satisfies Record<string, ProductoBlog>;

export type ClaveBlog = keyof typeof PRODUCTOS_BLOG;
export const CLAVES_BLOG = Object.keys(PRODUCTOS_BLOG) as ClaveBlog[];
export const productoBlog = (clave: string): ProductoBlog | null => (Object.hasOwn(PRODUCTOS_BLOG, clave) ? PRODUCTOS_BLOG[clave as ClaveBlog] : null);
