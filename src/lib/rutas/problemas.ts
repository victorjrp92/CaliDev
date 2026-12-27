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
export const CON_SISTEMA_A_MEDIDA = "Con un sistema hecho a tu medida.";

/** Los seis problemas del selector. El orden manda: `sectores.ts` y `origen.ts` los citan por posición. */
export const PROBLEMAS: Problema[] = [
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
];
