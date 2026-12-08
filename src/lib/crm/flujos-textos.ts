/**
 * Los cuatro flujos de los agentes (spec-vendedor §7, ola 4 del 8-dic-2026),
 * sin base de datos: los usan el esquema (texto inicial), la API y la UI.
 *
 * - seguimiento: deja un borrador en Hoy para el lead que se enfrió; lo envía una persona.
 * - adopcion, novedades y blog: envían solos, pero solo con el flujo activo y
 *   aprobado por Victor en su versión actual.
 */
export const TIPOS_FLUJO = ["seguimiento", "adopcion", "novedades", "blog"] as const;
export type TipoFlujo = (typeof TIPOS_FLUJO)[number];
export const esTipoFlujo = (v: unknown): v is TipoFlujo => typeof v === "string" && (TIPOS_FLUJO as readonly string[]).includes(v);

export type InfoFlujo = {
  nombre: string;
  /** A quién le llega, en una frase. */
  a_quien: string;
  /** Qué significa `dias` en este flujo. */
  dias: string;
  /** Comercial lleva enlace de baja y respeta la baja comercial; servicio, la de servicio. */
  categoria: "comercial" | "servicio";
  /** false = solo deja borradores: no necesita aprobación para salir. */
  envia_solo: boolean;
  variables: string[];
};

export const INFO_FLUJO: Record<TipoFlujo, InfoFlujo> = {
  seguimiento: {
    nombre: "Seguimiento de ventas",
    a_quien: "Leads abiertos con correo que llevan días sin movimiento. Deja un borrador en Hoy; lo envía quien vende.",
    dias: "Días sin movimiento para considerar frío un lead",
    categoria: "comercial",
    envia_solo: false,
    variables: ["{nombre}", "{empresa}", "{vendedor}"],
  },
  adopcion: {
    nombre: "Adopción",
    a_quien: "Clientes que recibieron la app y no la usan. Si no reaccionan al correo, crea una tarea para llamarlos.",
    dias: "Días entre un recordatorio y el siguiente paso",
    categoria: "servicio",
    envia_solo: true,
    variables: ["{nombre}", "{empresa}", "{producto}"],
  },
  novedades: {
    nombre: "Novedades",
    a_quien: "Clientes del producto de cada novedad (o de todos). Cada novedad la aprueba Victor antes de salir.",
    dias: "Días que una novedad aprobada sigue saliendo",
    categoria: "servicio",
    envia_solo: true,
    variables: ["{nombre}", "{empresa}", "{producto}", "{titulo}", "{novedad}"],
  },
  blog: {
    nombre: "Blog",
    a_quien: "Personas que marcaron «quiero recibir novedades». Un correo corto por artículo nuevo en español.",
    dias: "Días que un artículo nuevo sigue saliendo",
    categoria: "comercial",
    envia_solo: true,
    variables: ["{nombre}", "{titulo}", "{resumen}", "{enlace}"],
  },
};

/** Texto inicial de cada flujo [tipo, asunto, cuerpo]. Se siembra una vez; lo editado no se pisa. */
export const TEXTOS_FLUJO: [TipoFlujo, string, string][] = [
  [
    "seguimiento",
    "¿Seguimos con {empresa}?",
    "Hola {nombre}, te escribo para retomar lo que hablamos. ¿Te sirve una llamada corta esta semana para ver el siguiente paso?\n\n{vendedor}",
  ],
  [
    "adopcion",
    "¿Te ayudamos a arrancar con {producto}?",
    "Hola {nombre}, vimos que esta semana en {empresa} todavía no han entrado a {producto}. Si algo los frena (accesos, por dónde empezar, cargar los datos), respóndenos este correo y lo resolvemos juntos en 15 minutos.\n\nEquipo Calidev",
  ],
  ["novedades", "Novedades de {producto}: {titulo}", "Hola {nombre},\n\n{novedad}\n\nCualquier duda, responde este correo.\nEquipo Calidev"],
  ["blog", "{titulo}", "Hola {nombre}, publicamos un artículo nuevo que te puede servir:\n\n{titulo}\n{resumen}\n\nLéelo aquí: {enlace}\n\nEquipo Calidev"],
];

/** Variables propias del flujo ({producto}, {titulo}…). Las de siempre ({nombre}, {empresa}, {vendedor}) las pone `rellenar`. */
export function conVariables(texto: string, v: Record<string, string | null | undefined>): string {
  return texto.replace(/\{(producto|titulo|resumen|enlace|novedad)\}/g, (_, k: string) => v[k]?.trim() || (k === "producto" ? "la app" : ""));
}
