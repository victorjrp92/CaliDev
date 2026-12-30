/**
 * Qué se le ofrece a cada tipo de empresa y cómo se reconoce. El agente solo
 * redacta la entrada del correo (lo que vio en la web de esa empresa); la
 * prueba, la pregunta, la salida y la frase de la llamada van aquí, con texto
 * aprobado, para que el modelo no pueda inventar cifras ni promesas.
 *
 * SeiriLegal es `soloLlamada`: España (LSSI, art. 21) y Alemania (UWG, § 7)
 * prohíben el correo comercial no pedido, también entre empresas, y un abogado
 * es a quien menos conviene escribirle sin permiso.
 *
 * `senales` puntúa sin gastar modelo: [patrón, veces que debe aparecer en la
 * web, puntos, razón que se muestra]. Las de ServiNomic se calibraron el
 * 27-dic-2026 leyendo 130 webs de empresas de aseo; las demás siguen sin
 * calibrar y se corrigen con lo que respondan los vendedores (aprendizaje.ts).
 */
export type Producto = {
  nombre: string;
  /** Lo que se teclea en Google Maps para encontrar empresas así. */
  buscar: readonly string[];
  sector: string;
  dolor: string;
  /** Primera frase de la llamada. */
  llamada: string;
  prueba: string;
  segundo: string;
  soloLlamada?: true;
  categoria: RegExp;
  ajena: RegExp;
  /** Se mira contra el nombre: cadenas y franquicias que deciden en otra parte. */
  excluir?: RegExp;
  /** Nota de Google entre estos dos valores y con este mínimo de reseñas. */
  nota?: { min: number; max: number; resenas: number };
  senales: readonly (readonly [RegExp, number, number, string])[];
};

export const PRODUCTOS = {
  servinomic: {
    nombre: "ServiNomic",
    buscar: ["empresa de aseo", "cuidado de adultos mayores a domicilio", "servicio de jardinería"],
    sector: "empresas que mandan personal por turnos a casas y oficinas: limpieza, cuidado a domicilio o jardinería",
    dolor:
      "cuadrar cada semana quién va a qué cliente, cubrir ausencias, contar las horas de cada persona y liquidar los pagos, casi siempre entre WhatsApp y Excel y en manos de una sola persona",
    llamada: "Buen día, le llamo de Cali Dev. Trabajamos con empresas que mandan personal a varios clientes. ¿Quién cuadra allá los turnos de la semana, y cuánto tiempo le quita?",
    prueba:
      "Con la dueña de una empresa de limpieza encontramos en qué se le iba el tiempo. Pasó de dirigir a 10 personas a dirigir a 33, y hoy termina su jornada seis horas antes. Los horarios, las horas y los pagos de su equipo los lleva en ServiNomic, el sistema que hicimos para eso.",
    segundo:
      "Les escribí hace unos días sobre los horarios y los pagos del equipo. Lo resumo en una pregunta: si mañana faltan dos personas, ¿cuánto se demoran en saber quién las puede cubrir? En ServiNomic eso se ve en una pantalla. ¿Se las muestro?",
    categoria: /limpieza|aseo|mantenimiento|jardin|enfermer|cuidado|adulto mayor|asistencia/i,
    ajena: /proveedor|fábrica|mayorista|distribuidor|almac|tienda|bodega|administraci|residuos|basura|fumiga|alfombra|piscina|tapicer|lavander|tintorer|públicos|vivero|hospital|clínica|residencia|geriátric|hogar de/i,
    senales: [
      [/operari[oa]s|personal de aseo|auxiliares|cuidador|enfermer|jardiner|colaborador|equipo humano|personal capacitado/g, 2, 20, "habla de su personal"],
      [/trabaj[ea] con nosotros|hoja de vida|vacante|únete a/g, 1, 15, "está contratando"],
      [/oficinas|copropiedad|conjuntos residenciales|colegios|clínicas|hospital|centros comerciales/g, 3, 15, "atiende empresas y edificios"],
      [/por horas|por días|domicilio|hogares|a tu casa/g, 1, 20, "manda gente por horas o por días"],
    ],
  },
  seiricon: {
    nombre: "Seiricon",
    buscar: ["empresa constructora", "remodelaciones"],
    sector: "constructoras y empresas de remodelación con varias obras a la vez",
    dolor: "saber cómo va cada obra sin ir hasta ella, con los avances repartidos en fotos de WhatsApp y llamadas",
    llamada: "Buen día, le llamo de Cali Dev. Trabajamos con empresas que llevan varias obras a la vez. Cuando usted no está en la obra, ¿cómo se entera de cómo va?",
    prueba:
      "Para eso hicimos Seiricon: cada avance llega con foto, lugar y hora, y ustedes lo aprueban o lo devuelven desde el celular. Quien está en la obra reporta con un enlace, sin instalar nada.",
    segundo:
      "Les escribí hace unos días sobre el seguimiento de sus obras. Lo resumo en una pregunta: ¿cuántas llamadas hacen al día para saber cómo va cada una? Con Seiricon el avance llega solo, con foto, lugar y hora. ¿Se lo muestro?",
    categoria: /construc|contratista|remodela|obra|reforma/i,
    ajena: /proveedor|ferreter|material|tienda|fábrica|mayorista|distribuidor|inmobiliaria|alquiler|arquitect/i,
    senales: [
      [/proyectos|obras/g, 4, 20, "tiene varias obras"],
      [/residente de obra|contratistas|personal calificado|mano de obra/g, 1, 20, "habla de su gente en obra"],
      [/trabaj[ea] con nosotros|hoja de vida|vacante/g, 1, 15, "está contratando"],
      [/remodela|vivienda|acabados|edificio/g, 3, 15, "hace vivienda o remodelación"],
    ],
  },
  seirilegal: {
    nombre: "SeiriLegal",
    buscar: ["abogados"],
    sector: "despachos de abogados con varios casos abiertos a la vez",
    dolor: "tener las fechas, los documentos y los cobros de cada caso repartidos entre carpetas, correos y la memoria de cada abogado",
    llamada: "Buen día, le llamo de Cali Dev. Trabajamos con despachos de abogados. ¿Dónde llevan hoy las fechas y los documentos de cada caso?",
    prueba: "Para eso hicimos SeiriLegal: reúne las fechas, los documentos y los cobros de cada caso, con lo urgente en primer lugar.",
    segundo: "",
    soloLlamada: true,
    categoria: /abogad|jurídic|legal|derecho/i,
    ajena: /notar|juzgado|universidad|facultad|consultorio jurídico|defensor|fiscal|público/i,
    senales: [
      [/nuestro equipo|nuestros abogados|abogados especialistas|asociados|socios/g, 1, 20, "son varios abogados"],
      [/derecho (laboral|civil|penal|de familia|comercial|administrativo|migratorio)|extranjería|visas/g, 2, 20, "lleva varias áreas"],
      [/procesos|demandas|casos|trámites/g, 3, 10, "lleva muchos casos"],
    ],
  },
  seirihost: {
    nombre: "SeiriHost",
    buscar: ["hotel"],
    sector: "hoteles independientes de menos de 50 habitaciones",
    dolor: "saber qué dicen los huéspedes, cómo va la ocupación y cuánto gana el hotel sin revisar varias páginas y hojas de cálculo",
    llamada: "Buen día, le llamo de Cali Dev. Vi las reseñas del hotel en Google. ¿Quién las lee allá, y qué hacen con lo que más se repite?",
    prueba:
      "Estamos terminando SeiriHost: junta las calificaciones de los huéspedes, la ocupación y los números del hotel en una sola pantalla. Buscamos hoteles independientes que quieran ser de los primeros en usarlo.",
    segundo:
      "Les escribí hace unos días sobre las calificaciones del hotel. Lo resumo en una pregunta: ¿cuántas páginas abren para saber cómo los calificaron esta semana y cómo va la ocupación? En SeiriHost eso se ve en una pantalla. ¿Se la muestro?",
    categoria: /hotel|hostal|hospedaje|posada/i,
    ajena: /motel|apartament|hostel|agencia|restaurante|escuela/i,
    excluir: /\b(ibis|hilton|marriott|sheraton|novotel|mercure|holiday inn|wyndham|ramada|radisson|hyatt|intercontinental|nh|ghl|dann|estelar|decameron|movich|sonesta|best western|four points|courtyard|hampton|oyo|ayenda|selina|spiwak|cosmos|tequendama|dorado plaza|faranda|germán morales)\b/i,
    nota: { min: 3.6, max: 4.2, resenas: 100 },
    senales: [
      [/reserv/g, 2, 10, "toma reservas en su web"],
      [/habitacion/g, 2, 10, "describe sus habitaciones"],
    ],
  },
} as const satisfies Record<string, Producto>;

export type ClaveProducto = keyof typeof PRODUCTOS;
export const esProducto = (v: unknown): v is ClaveProducto => typeof v === "string" && Object.hasOwn(PRODUCTOS, v);
export const productoDe = (clave: string): Producto | null => (esProducto(clave) ? PRODUCTOS[clave] : null);
