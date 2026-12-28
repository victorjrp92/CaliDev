import type { Idioma } from "@/lib/rutas/idioma";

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

export const SECTORES: Record<Idioma, Record<ClaveSector, TextosSector>> = {
  es: {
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
  },
  en: {
    servicios: {
      etiqueta: "Service company",
      detalle: "Cleaning, maintenance, gardening",
      soy: "a service company",
      negocio: "your company",
      titulo: "Yours is ready: ServiNomic",
      sistema: "With ServiNomic, our system for service companies. It's ready to use.",
      hoy: [
        "Your people call you to know where to go, what to bring and what to do. If you don't answer, everything stops.",
        "You do plenty of jobs, pay the team, buy supplies, and at the end of the month you don't know what's left.",
        "The jobs are in an Excel, the clients on your phone and the payments in a notebook.",
        "You do good work and your clients recommend you, but whoever looks for you online can't find you.",
        "Every week you put the schedule together, count each person's hours and work out the pay by hand.",
        "You have work and good people, but everyone is always rushing and you don't know why.",
      ],
      luego: {},
    },
    constructora: {
      etiqueta: "Construction company",
      detalle: "New builds and renovations",
      soy: "a construction company",
      negocio: "your construction company",
      titulo: "Yours is ready: Seiricon",
      sistema: "With Seiricon, our system for construction companies. It's ready to use.",
      hoy: [
        "They call you from every site. To know how one is going, you have to drive there.",
        "You buy materials, pay the contractors, and only at the end do you know whether the job made money.",
        "The budget is in Excel, the progress in loose photos and the to-do list in the foreman's head.",
        "You've delivered good projects, but whoever looks for a construction company can't find you.",
        "Every week you ask for photos, ask how everything is going and put together the same report.",
        "The projects run late, everyone says they're going well and you don't know where the problem is.",
      ],
      luego: {
        0: "Every step reaches you with a photo, the place and the time. You approve it from your phone, without driving to the site.",
        1: "You see what each project has spent while you can still correct it.",
        2: "The budget, the photos and the to-do list of each project are all in the same place.",
        4: "The project report is put together from what your people have already uploaded.",
      },
      tira: [
        ["A photo goes up", "From the site, with a phone"],
        ["Place and time are saved", "Nothing else to fill in"],
        ["You get it to approve", "You approve it or send it back"],
        ["Progress is updated", "For the whole project"],
        ["Monday's report", "Arrives without anyone asking"],
      ],
    },
    legal: {
      etiqueta: "Law firm",
      detalle: "Lawyers and advisers",
      soy: "a law firm",
      negocio: "your law firm",
      titulo: "Yours is ready: SeiriLegal",
      sistema: "With SeiriLegal, our system for law firms. It's ready to use.",
      hoy: [
        "Everything goes through you: every document, every date and every client asking how their case is going.",
        "Some cases take weeks of your time and you don't know what they left you or who owes you.",
        "The dates are in a calendar, the documents in folders and the payments in an Excel.",
        "You know your work well, but whoever needs a lawyer can't find you.",
        "You ask for the same documents again and again, and answer the same question all day: how is my case going?",
        "There's a lot of work and everyone is chasing dates, but you don't know what to put in order first.",
      ],
      luego: {
        0: "Each person knows what's theirs to do and by when. You see the urgent cases first.",
        1: "You see what has been paid in each case and what is still owed.",
        2: "The dates, documents and payments of each case are all in the same place.",
        4: "You see at once which document is missing in each case, without opening folder after folder.",
      },
      tira: [
        ["A new case arrives", "It opens with its details"],
        ["Documents are requested", "With the list of what's missing"],
        ["The deadline is noted", "And who has to meet it"],
        ["It warns before it's due", "To the person in charge"],
        ["Monday's report", "Arrives without anyone asking"],
      ],
    },
    hotel: {
      etiqueta: "Hotel",
      detalle: "Hotels and hostels",
      soy: "a hotel",
      negocio: "your hotel",
      titulo: "Yours is coming soon: SeiriHost",
      sistema: "With a system made for your hotel. And SeiriHost, our system for hotels, is almost here.",
      con: { 1: "With SeiriHost, our system for hotels. It's coming soon and we're looking for the first hotels." },
      hoy: [
        "They call you about a key, a booking or an unhappy guest, even on your day off.",
        "Your rooms are full and you still don't know what you kept this month.",
        "The bookings are in one program, the cleaning on paper and the expenses in an Excel.",
        "Your hotel is good, but whoever is looking for a place to sleep finds others first.",
        "Every day you copy the same details by hand: who arrives, who leaves and which room is ready.",
        "Some months it fills up and others it doesn't, and nobody really knows why.",
      ],
      luego: { 1: "You open one screen and see what came in, what went out and what was left." },
      tira: [
        ["A booking comes in", "From your website or another one"],
        ["The room is prepared", "With the arrival time"],
        ["Housekeeping is told", "On the right person's phone"],
        ["Guests give their opinion", "All of them, when they leave"],
        ["Monday's report", "Arrives without anyone asking"],
      ],
    },
    otra: {
      etiqueta: "Other",
      detalle: "Shop, restaurant, clinic, factory",
      soy: "",
      negocio: "your business",
      titulo: "Yours isn't here? We build it around you",
      sistema: "With a system built around the way you work.",
      hoy: [],
      luego: {},
      tira: [
        ["An order comes in", "The client makes it on your website"],
        ["It goes to someone", "Whoever should handle it"],
        ["Stock is updated", "No counting by hand"],
        ["The invoice is made", "With the order details"],
        ["Monday's report", "Arrives without anyone asking"],
      ],
    },
  },
};
