import type { Idioma } from "@/lib/rutas/idioma";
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

export const PREGUNTAS_FRECUENTES: Record<Idioma, PreguntaFrecuente[]> = {
  es: [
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
  ],
  en: [
    {
      sector: "servicios",
      pregunta: "Do you have something ready for cleaning or maintenance companies?",
      respuesta:
        "Yes, ServiNomic. You see the day's jobs and who is doing them, your clients, and your team's hours and pay. If you need something different, we talk about it on the call.",
      claves:
        "servinomic cleaning cleaners maintenance gardening landscaping software system program app",
    },
    {
      sector: "constructora",
      pregunta: "Do you have something ready for construction companies?",
      respuesta:
        "Yes, Seiricon. Every step arrives with a photo, the place and the time, and you approve it or send it back. The people on site report through a link, with nothing to install.",
      claves:
        "seiricon construction builder builders building site software system program app",
    },
    {
      sector: "legal",
      pregunta: "Do you have something ready for law firms?",
      respuesta:
        "Yes, SeiriLegal. You see the dates, documents and payments of each case, with the urgent things on top. It works for lawyers in any field.",
      claves:
        "seirilegal law firm legal lawyer lawyers attorney attorneys solicitor software system program app",
    },
    {
      sector: "hotel",
      pregunta: "Do you have something ready for hotels?",
      respuesta:
        "Almost. SeiriHost is coming soon and we're looking for the first hotels. It brings together your guests' ratings, your occupancy and the hotel's numbers. Write to us and we'll show it to you.",
      claves:
        "seirihost hotel hotels hostel guest guests software system program app",
    },
    {
      pregunta: "Do you build software or give advice?",
      respuesta:
        "Both. First we put the way you work in order: who does what, and when. Then, if it's needed, we build the program that helps.",
      claves:
        "service services offer provide advice consulting consultancy strategy",
    },
    {
      pregunta: "How much does it cost?",
      respuesta:
        "The first call is free. The price of the work depends on what you need, and we give it to you before we start. You decide whether to go ahead.",
      claves:
        "!cost !costs !price !prices !pricing !charge !fee !fees !rate !rates !much expensive cheap budget pay money free quote afford",
    },
    {
      pregunta: "How long does it take?",
      respuesta:
        "It depends on what needs to be done. The plan tells you how long it takes, and every week or two you see progress.",
      claves:
        "!long !take !takes !deadline !soon !quickly time weeks months delivery fast ready",
    },
    {
      pregunta: "Do I have to pay every month?",
      respuesta:
        "For the website, no. For the systems in the Seiri series, yes: a monthly fee that you know before you start. If anything else has a monthly payment, we tell you in the plan.",
      claves:
        "!monthly !month !subscription !recurring maintenance fixed",
    },
    {
      pregunta: "Does it work if my business is small?",
      respuesta:
        "Yes. We look at how you work and what you need, whatever your size.",
      claves:
        "small tiny startup entrepreneur freelancer starting new size big large restaurant shop store",
    },
    {
      pregunta: "Do I need to know about technology?",
      respuesta:
        "No. We leave it working and stay with your team while they learn to use it.",
      claves:
        "know technology technical tech difficult hard complicated learn teach training train computer",
    },
    {
      pregunta: "I already use other programs. Do I have to throw them out?",
      respuesta:
        "Not always. If what you have works for you, we connect it to the rest. We only change what's holding you back.",
      claves:
        "programs tools throw change replace switch migrate already using connect integrate current existing keep",
    },
    {
      pregunta: "Who owns what you build?",
      respuesta:
        "What we build for you is yours: we hand over everything, passwords included. If you use a system from the Seiri series, the program is ours and your information is still yours.",
      claves:
        "own owns owner ownership property mine yours passwords code source leave leaving stop cancel contract",
    },
    {
      pregunta: "Is my information safe?",
      respuesta:
        "Each person on your team sees only what concerns them, and you decide who gets in.",
      claves:
        "safe safety secure security information data privacy private protect protected steal hacked confidential gdpr",
    },
    {
      pregunta: "Do you work with companies in other countries?",
      respuesta:
        "Yes. We've worked with companies in Colombia and Australia. On the call we check what changes in your country.",
      claves:
        "country countries companies abroad city remote remotely online where located based usa uk states canada europe germany spain england ireland australia colombia cali english",
    },
    {
      pregunta: "What happens on the first call?",
      respuesta:
        "You talk for 30 minutes with Karen or Victor about your business and what's holding you back most. We tell you where we would start, and there's no obligation.",
      claves:
        "call meeting appointment book booking schedule first talk speak contact obligation start begin video",
    },
  ],
};
