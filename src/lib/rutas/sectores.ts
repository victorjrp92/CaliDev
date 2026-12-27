/**
 * Lo que cambia en la portada según el tipo de empresa.
 *
 * `hoy` sigue el orden de los seis problemas de `problemas.ts`; `luego` solo
 * trae los que se cuentan distinto, y el resto usa el texto general.
 */
export type ClaveSector = "servicios" | "constructora" | "legal" | "hotel" | "otra";

export type TextosSector = {
  etiqueta: string;
  detalle: string;
  /** Cómo se presenta la persona en el mensaje de WhatsApp. Vacío: no se dice. */
  soy: string;
  negocio: string;
  /** Título que toma la fila de sistemas. */
  titulo: string;
  sistema: string;
  /** Con qué se arregla un problema concreto, si no es con `sistema`. */
  con?: Partial<Record<number, string>>;
  hoy: string[];
  luego: Partial<Record<number, string>>;
  /** Los cinco pasos de «Tareas que se hacen solas», contados para su sector. */
  tira?: [string, string][];
};

export const SECTORES: Record<ClaveSector, TextosSector> = {
  servicios: {
    etiqueta: "Empresa de servicios",
    detalle: "Limpieza, mantenimiento, jardinería",
    soy: "una empresa de servicios",
    negocio: "tu empresa",
    titulo: "El tuyo ya está listo: ServiNomic",
    sistema: "Con ServiNomic, nuestro sistema para empresas de servicios. Ya está listo.",
    hoy: [
      "Tu gente te llama para saber a dónde ir, qué llevar y qué hacer. Si no contestas, se para todo.",
      "Haces muchos servicios, pagas al equipo, compras insumos y al final del mes no sabes cuánto quedó.",
      "Los servicios están en un Excel, los clientes en el celular y los pagos en un cuaderno.",
      "Haces bien tu trabajo y tus clientes te recomiendan, pero quien te busca en internet no te encuentra.",
      "Cada semana armas los horarios, cuentas las horas de cada persona y sacas los pagos a mano.",
      "Tienes trabajo y buena gente, pero siempre están corriendo y no sabes por qué.",
    ],
    luego: {},
  },
  constructora: {
    etiqueta: "Constructora",
    detalle: "Obras y remodelaciones",
    soy: "una constructora",
    negocio: "tu constructora",
    titulo: "El tuyo ya está listo: Seiricon",
    sistema: "Con Seiricon, nuestro sistema para constructoras. Ya está listo.",
    hoy: [
      "Te llaman de todas las obras. Para saber cómo va una, tienes que ir hasta allá.",
      "Se compra material, se les paga a los contratistas y solo al final sabes si la obra dejó ganancia.",
      "El presupuesto está en Excel, los avances en fotos sueltas y los pendientes en la cabeza del maestro.",
      "Has entregado buenas obras, pero quien busca una constructora no te encuentra.",
      "Cada semana pides fotos, preguntas cómo va todo y armas el mismo reporte.",
      "Las obras se atrasan, todos dicen que van bien y no sabes dónde está el problema.",
    ],
    luego: {
      0: "Cada avance te llega con foto, lugar y hora. Lo apruebas desde el celular, sin ir hasta la obra.",
      1: "Ves cuánto va gastado en cada obra mientras todavía puedes corregir.",
      2: "El presupuesto, las fotos y los pendientes de cada obra quedan en el mismo lugar.",
      4: "El reporte de la obra se arma con lo que tu gente ya subió.",
    },
    tira: [
      ["Sube una foto", "Desde la obra, con el celular"],
      ["Queda con lugar y hora", "Sin llenar nada más"],
      ["Te llega para aprobar", "La apruebas o la devuelves"],
      ["Se actualiza el avance", "El de toda la obra"],
      ["Informe del lunes", "Llega sin que nadie lo pida"],
    ],
  },
  legal: {
    etiqueta: "Despacho legal",
    detalle: "Abogados y asesores",
    soy: "un despacho legal",
    negocio: "tu despacho",
    titulo: "El tuyo ya está listo: SeiriLegal",
    sistema: "Con SeiriLegal, nuestro sistema para despachos legales. Ya está listo.",
    hoy: [
      "Todo pasa por ti: cada escrito, cada fecha y cada cliente que pregunta cómo va su caso.",
      "Hay casos que te quitan semanas y no sabes cuánto te dejaron ni quién te debe.",
      "Las fechas están en una agenda, los documentos en carpetas y los cobros en un Excel.",
      "Conoces bien tu trabajo, pero quien necesita un abogado no te encuentra.",
      "Pides los mismos documentos una y otra vez y contestas todo el día la misma pregunta: ¿cómo va mi caso?",
      "Hay mucho trabajo y todos corren con las fechas, pero no sabes qué ordenar primero.",
    ],
    luego: {
      0: "Cada persona sabe qué le toca y para cuándo. Tú ves los casos urgentes primero.",
      1: "Ves qué se cobró en cada caso y qué falta por cobrar.",
      2: "Las fechas, los documentos y los cobros de cada caso quedan en el mismo lugar.",
      4: "Ves de una vez qué documento falta en cada caso, sin abrir carpeta por carpeta.",
    },
    tira: [
      ["Llega un caso nuevo", "Se abre con sus datos"],
      ["Se piden los documentos", "Con la lista de lo que falta"],
      ["Se anota la fecha límite", "Y quién la cumple"],
      ["Avisa antes de que venza", "A la persona encargada"],
      ["Informe del lunes", "Llega sin que nadie lo pida"],
    ],
  },
  hotel: {
    etiqueta: "Hotel",
    detalle: "Hoteles y hostales",
    soy: "un hotel",
    negocio: "tu hotel",
    titulo: "El tuyo sale pronto: SeiriHost",
    sistema: "Con un sistema hecho para tu hotel. Además, ya casi sale SeiriHost, nuestro sistema para hoteles.",
    /* SeiriHost muestra calificaciones, ocupación y números: solo se ofrece como respuesta al problema de la plata. */
    con: { 1: "Con SeiriHost, nuestro sistema para hoteles. Sale pronto y buscamos los primeros hoteles." },
    hoy: [
      "Te llaman por una llave, por una reserva o por un huésped molesto, aunque sea tu día libre.",
      "Tienes las habitaciones llenas y aun así no sabes cuánto te quedó este mes.",
      "Las reservas están en un programa, la limpieza en un papel y los gastos en un Excel.",
      "Tu hotel es bueno, pero quien busca dónde dormir encuentra primero a otros.",
      "Cada día pasas los mismos datos a mano: quién llega, quién sale y qué habitación está lista.",
      "Unos meses se llena y otros no, y nadie sabe bien por qué.",
    ],
    luego: { 1: "Abres una pantalla y ves cuánto entró, cuánto salió y cuánto quedó." },
    tira: [
      ["Entra una reserva", "De tu página o de otro portal"],
      ["Se prepara la habitación", "Con la hora de llegada"],
      ["Se avisa a limpieza", "Al celular de quien le toca"],
      ["Se le pide su opinión", "A todos, al salir"],
      ["Informe del lunes", "Llega sin que nadie lo pida"],
    ],
  },
  otra: {
    etiqueta: "Otra",
    detalle: "Tienda, restaurante, clínica, fábrica",
    soy: "",
    negocio: "tu negocio",
    titulo: "¿El tuyo no está? Lo hacemos a tu medida",
    sistema: "Con un sistema hecho a tu medida.",
    hoy: [],
    luego: {},
    tira: [
      ["Entra un pedido", "El cliente lo hace en tu página"],
      ["Se le asigna a alguien", "A quien le toca"],
      ["Se descuenta del inventario", "Sin contar a mano"],
      ["Se hace la factura", "Con los datos del pedido"],
      ["Informe del lunes", "Llega sin que nadie lo pida"],
    ],
  },
};
