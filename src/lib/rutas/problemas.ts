import type { Idioma } from "@/lib/rutas/idioma";

/** Color de la línea que dibuja la ruta; son los de `[data-color]` en base.css. */
export type ColorVia = "tinta" | "mandarina" | "cobalto" | "amarillo";

export type Problema = {
  /** Lo que se lee en el botón. */
  dolor: string;
  color: ColorVia;
  hoy: string;
  paradas: string[];
  luego: string;
  boton: string;
  /** Cómo se cuenta el problema en el mensaje de WhatsApp. */
  wa: string;
};

/** Con qué se arregla cuando aún no sabemos qué tipo de empresa es. */
export const CON_SISTEMA_A_MEDIDA: Record<Idioma, string> = {
  es: "Con un sistema hecho a tu medida.",
  en: "With a system built around the way you work.",
};

/** Los seis problemas del selector. El orden manda: `sectores.ts` y `origen.ts` los citan por posición. */
export const PROBLEMAS: Record<Idioma, Problema[]> = {
  es: [
    {
      dolor: "Si yo no estoy, esto no funciona",
      color: "amarillo",
      hoy: "Te llaman en la noche, en el almuerzo y en vacaciones. Nadie decide nada sin preguntarte.",
      paradas: [
        "Vemos en qué se te va el día",
        "Dejamos claro quién hace qué",
        "Lo repetido se hace solo",
        "Recuperas tu tiempo",
      ],
      luego: "Tu equipo sabe qué hacer sin preguntarte todo. Apagas el celular un rato y el negocio sigue.",
      boton: "Quiero que funcione sin mí",
      wa: "el negocio no funciona si yo no estoy",
    },
    {
      dolor: "Vendo cada vez más, pero ¿dónde está la plata?",
      color: "tinta",
      hoy: "Vender más no siempre es ganar más. A veces el cliente que más te compra es el que menos te deja.",
      paradas: [
        "Seguimos la plata",
        "Vemos por dónde se va",
        "Lo dejamos en una pantalla",
        "Sabes cuánto ganas",
      ],
      luego: "¿Cuánto te quedó ayer? Lo miras en el celular y lo sabes.",
      boton: "Quiero saber cuánto gano",
      wa: "vendo, pero no sé cuánto gano",
    },
    {
      dolor: "Tengo un Excel para todo y tiempo para nada",
      color: "cobalto",
      hoy: "Una parte está en el Excel, otra en el cuaderno y otra en la cabeza de alguien.",
      paradas: [
        "Juntamos todo",
        "Lo ordenamos",
        "Queda en un solo programa",
        "Todos ven lo mismo",
      ],
      luego: "Cada cosa se escribe una sola vez y todos la encuentran, en la oficina o en la calle.",
      boton: "Quiero tener todo en un lugar",
      wa: "tengo todo en Excel y papeles",
    },
    {
      dolor: "Mi negocio es bueno, pero casi nadie lo conoce",
      color: "mandarina",
      hoy: "La gente te busca y no te encuentra. O entra a tu página y no entiende qué vendes.",
      paradas: [
        "Definimos a quién le vendes",
        "Hacemos tu página",
        "La preparamos para Google",
        "Te escriben",
      ],
      luego: "Quien te busca te encuentra, entiende qué haces y te puede escribir ahí mismo.",
      boton: "Quiero que me encuentren",
      wa: "mi negocio es bueno, pero casi nadie lo conoce",
    },
    {
      dolor: "Pierdo horas haciendo siempre lo mismo",
      color: "amarillo",
      hoy: "Copias los mismos datos de un lado a otro, haces la misma cuenta y mandas el mismo reporte.",
      paradas: [
        "Anotamos lo que repites",
        "Quitamos lo que sobra",
        "El programa hace el resto",
        "Te queda tiempo libre",
      ],
      luego: "Lo que te quitaba la tarde se hace solo. Tú revisas que esté bien y sigues.",
      boton: "Quiero dejar de repetir lo mismo",
      wa: "pierdo horas haciendo siempre lo mismo",
    },
    {
      dolor: "Sé que algo anda mal, pero no sé qué",
      color: "tinta",
      hoy: "Todo parece urgente y cada quien te recomienda lo que vende.",
      paradas: [
        "Hablamos 30 minutos",
        "Miramos tu negocio",
        "Recibes un plan",
        "Tú decides",
      ],
      luego: "Sabes qué arreglar primero, cuánto cuesta y qué puede esperar.",
      boton: "Quiero saber por dónde empezar",
      wa: "algo anda mal, pero no sé qué es",
    },
  ],
  en: [
    {
      dolor: "If I'm not there, nothing works",
      color: "amarillo",
      hoy: "They call you at night, at lunch and on vacation. Nobody decides anything without asking you.",
      paradas: [
        "We see where your day goes",
        "We make it clear who does what",
        "Repeated work does itself",
        "You get your time back",
      ],
      luego: "Your team knows what to do without asking you everything. You switch your phone off for a while and the business carries on.",
      boton: "I want it to work without me",
      wa: "the business doesn't work if I'm not there",
    },
    {
      dolor: "I sell more and more, but where is the money?",
      color: "tinta",
      hoy: "Selling more isn't always earning more. Sometimes the client who buys the most leaves you the least.",
      paradas: [
        "We follow the money",
        "We see where it leaks out",
        "We put it on one screen",
        "You know what you earn",
      ],
      luego: "How much did you keep yesterday? You look at your phone and you know.",
      boton: "I want to know what I earn",
      wa: "we sell, but I don't know how much we earn",
    },
    {
      dolor: "I have an Excel for everything and time for nothing",
      color: "cobalto",
      hoy: "One part is in Excel, another in the notebook and another in somebody's head.",
      paradas: [
        "We bring it all together",
        "We put it in order",
        "It lives in one program",
        "Everyone sees the same",
      ],
      luego: "Each thing is written down once and everyone can find it, in the office or out on the road.",
      boton: "I want everything in one place",
      wa: "everything is in Excel and on paper",
    },
    {
      dolor: "My business is good, but hardly anyone knows it",
      color: "mandarina",
      hoy: "People look for you and can't find you. Or they open your website and don't understand what you sell.",
      paradas: [
        "We define who you sell to",
        "We build your website",
        "We get it ready for Google",
        "People write to you",
      ],
      luego: "Whoever looks for you finds you, understands what you do and can write to you right there.",
      boton: "I want people to find me",
      wa: "my business is good, but hardly anyone knows it",
    },
    {
      dolor: "I lose hours doing the same thing over and over",
      color: "amarillo",
      hoy: "You copy the same data from one place to another, run the same numbers and send the same report.",
      paradas: [
        "We note what you repeat",
        "We remove what's in the way",
        "The program does the rest",
        "You have time to spare",
      ],
      luego: "What used to take your afternoon does itself. You check that it's right and move on.",
      boton: "I want to stop repeating myself",
      wa: "I lose hours doing the same thing over and over",
    },
    {
      dolor: "I know something is wrong, but not what",
      color: "tinta",
      hoy: "Everything looks urgent and everyone recommends whatever they sell.",
      paradas: [
        "We talk for 30 minutes",
        "We look at your business",
        "You get a plan",
        "You decide",
      ],
      luego: "You know what to fix first, what it costs and what can wait.",
      boton: "I want to know where to start",
      wa: "something is wrong, but I don't know what it is",
    },
  ],
};
