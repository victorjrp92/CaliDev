import type { ClaveSector } from "./sectores";

export type PreguntaFrecuente = {
  pregunta: string;
  respuesta: string;
  /**
   * Palabras con las que alguien preguntaría esto en el buscador de la página.
   * Las que llevan «!» dicen qué se pregunta (precio, plazo) y pesan más que el
   * tema del que se habla.
   */
  claves: string;
  /** Solo se enseña a quien dijo tener este tipo de empresa. */
  sector?: ClaveSector;
};

export const PREGUNTAS_FRECUENTES: PreguntaFrecuente[] = [
  {
    sector: "servicios",
    pregunta: "¿Tienen algo listo para empresas de limpieza, aseo o mantenimiento?",
    respuesta:
      "Sí, ServiNomic. Ahí ves los servicios del día y quién los atiende, los clientes, las horas y los pagos de tu equipo. Si necesitas algo distinto, lo hablamos en la llamada.",
    claves:
      "servinomic limpieza aseo mantenimiento jardineria software sistema programa aplicacion",
  },
  {
    sector: "constructora",
    pregunta: "¿Tienen algo listo para constructoras?",
    respuesta:
      "Sí, Seiricon. Cada avance llega con foto, lugar y hora, y tú lo apruebas o lo devuelves. Quien está en la obra reporta con un enlace, sin instalar nada.",
    claves:
      "seiricon constructora construccion obra obras software sistema programa aplicacion",
  },
  {
    sector: "legal",
    pregunta: "¿Tienen algo listo para despachos legales?",
    respuesta:
      "Sí, SeiriLegal. Ves las fechas, los documentos y los cobros de cada caso, con lo urgente arriba. Sirve para cualquier despacho de abogados.",
    claves:
      "seirilegal despacho legal legales abogado abogados juridico bufete software sistema programa aplicacion",
  },
  {
    sector: "hotel",
    pregunta: "¿Tienen algo listo para hoteles?",
    respuesta:
      "Casi. SeiriHost sale pronto y estamos buscando los primeros hoteles. Reúne las calificaciones de tus huéspedes, la ocupación y los números del hotel. Escríbenos y te lo mostramos.",
    claves:
      "seirihost hotel hoteles hostal huesped huespedes software sistema programa aplicacion",
  },
  {
    pregunta: "¿Ustedes hacen programas o dan asesoría?",
    respuesta:
      "Las dos cosas. Primero ordenamos cómo se trabaja: quién hace qué y cuándo. Después, si hace falta, construimos el programa que ayude.",
    claves:
      "servicio servicios hacen dedican ofrecen asesoria consultoria estrategia",
  },
  {
    pregunta: "¿Cuánto cuesta?",
    respuesta:
      "La primera llamada es gratis. El precio del trabajo depende de lo que necesites, y te lo damos antes de empezar. Tú decides si seguimos.",
    claves:
      "!cuesta !costo !precio !valor !vale !valen !sale !cobran !cobrar !tarifa caro barato presupuesto pagar plata gratis cotizar cotizacion",
  },
  {
    pregunta: "¿Cuánto se demora?",
    respuesta:
      "Depende de lo que haya que hacer. El plan te dice cuánto tarda, y cada una o dos semanas ves un avance.",
    claves:
      "!demora !demoran !tarda !tardan !plazo !dura tiempo semanas entrega rapido listo cuando",
  },
  {
    pregunta: "¿Tengo que pagar cada mes?",
    respuesta:
      "Por la página web, no. Por los sistemas de la serie Seiri, sí: una cuota mensual que conoces antes de empezar. Si otra cosa tiene algún pago mensual, te lo decimos en el plan.",
    claves:
      "!mensual !mensualidad !mes !cuota !suscripcion mantenimiento fijo",
  },
  {
    pregunta: "¿Sirve si mi negocio es pequeño?",
    respuesta:
      "Sí. Miramos cómo trabajas y qué necesitas, sea del tamaño que sea.",
    claves:
      "pequeño pequeña pyme emprendimiento emprendedor empezando nuevo chiquito tamaño grande restaurante tienda sirve",
  },
  {
    pregunta: "¿Tengo que saber de tecnología?",
    respuesta:
      "No. Lo dejamos funcionando y acompañamos a tu equipo mientras aprende a usarlo.",
    claves:
      "saber tecnologia dificil complicado aprender enseñan capacitacion capacitan entrenar computador usar",
  },
  {
    pregunta: "Ya uso otros programas. ¿Los tengo que botar?",
    respuesta:
      "No siempre. Si lo que tienes te sirve, lo conectamos con lo demás. Solo cambiamos lo que te esté frenando.",
    claves:
      "programas botar cambiar reemplazar migrar uso usamos conectar integrar tengo actual existente",
  },
  {
    pregunta: "¿De quién es lo que construyen?",
    respuesta:
      "Lo que hacemos a tu medida es tuyo: te entregamos todo, con sus claves. Si usas un sistema de la serie Seiri, el programa es nuestro y tu información sigue siendo tuya.",
    claves:
      "dueño propiedad mio tuyo claves codigo ir irme voy termino cancelar contrato llevo",
  },
  {
    pregunta: "¿Mi información está segura?",
    respuesta:
      "Cada persona de tu equipo ve solo lo que le toca, y tú decides quién entra.",
    claves:
      "segura seguridad seguro informacion datos privacidad proteger robar hackear confidencial",
  },
  {
    pregunta: "¿Trabajan con empresas de otros países?",
    respuesta:
      "Sí. Hemos trabajado con empresas en Colombia y en Australia. En la llamada revisamos qué cambia en tu país.",
    claves:
      "pais paises otro ciudad bogota medellin mexico españa ecuador peru chile argentina exterior extranjero remoto virtual donde ubicados cali colombia australia alemania",
  },
  {
    pregunta: "¿Qué pasa en la primera llamada?",
    respuesta:
      "Hablas 30 minutos con Karen o con Victor sobre tu negocio y lo que más te frena. Te contamos por dónde empezaríamos y no te compromete a nada.",
    claves:
      "llamada reunion cita agendar agendo primera primero hablar contactar compromiso empezar empiezo videollamada",
  },
];
