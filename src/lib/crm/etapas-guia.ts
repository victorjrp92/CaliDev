import type { Etapa } from "./etapas";
import type { EtapaCliente } from "./etapas-clientes";

/**
 * Qué se hace en cada etapa (Victor, 6-dic-2026): la estrategia de
 * comunicación, el mensaje de partida y cuántos días aguanta antes de
 * enfriarse. Puro: lo usan el tablero, el panel del caso y «Hoy».
 *
 * `limite` null = la etapa espera algo con fecha (una cita): no se enfría por
 * días, la avisa el próximo paso vencido.
 */
export type Guia = { estrategia: string; mensaje: string | null; limite: number | null };

export const GUIA_VENTA: Partial<Record<Etapa, Guia>> = {
  nuevo: {
    estrategia: "Pedir el correo e invitar a la 1.ª llamada.",
    mensaje: "Hola {nombre}, gracias por escribirnos. Para mostrarte cómo quedaría en {empresa}, ¿me compartes tu correo? Te mando la invitación a una llamada de 20 minutos.",
    limite: 2,
  },
  con_correo: {
    estrategia: "Recordar el enlace de agenda.",
    mensaje: "Hola {nombre}, te dejo el enlace para que elijas la hora de nuestra primera llamada: calidev.dev/agendar. Son 20 minutos y salimos con un diagnóstico de {empresa}.",
    limite: 3,
  },
  llamada1_agendada: { estrategia: "Recordatorios automáticos 1 h y 10 min antes. Preparar el brief.", mensaje: null, limite: null },
  llamada1_hecha: {
    estrategia: "Invitar a la 2.ª llamada con lo que vimos en la 1.ª.",
    mensaje: "Hola {nombre}, gracias por la llamada. En la segunda te mostramos cómo quedaría resuelto lo que hablamos de {empresa}. ¿Qué hora te sirve?",
    limite: 3,
  },
  llamada2_agendada: { estrategia: "Recordatorios automáticos. Llevar la propuesta lista.", mensaje: null, limite: null },
  llamada2_hecha: {
    estrategia: "La debemos nosotros: enviar la propuesta.",
    mensaje: "Hola {nombre}, como quedamos, aquí va la propuesta para {empresa}, con precio fijo por un año.",
    limite: 2,
  },
  propuesta: {
    estrategia: "La debe el cliente: seguir la decisión (precio, dudas, un caso parecido).",
    mensaje: "Hola {nombre}, ¿pudiste revisar la propuesta? Si te ayuda, te cuento cómo le fue a una empresa parecida en su primer mes.",
    limite: 5,
  },
};

export const GUIA_CLIENTES: Record<EtapaCliente, Guia> = {
  sin_arrancar: {
    estrategia: "Empujar el formulario de arranque.",
    mensaje: "Hola {nombre}, bienvenido. Para empezar a montar {empresa} solo falta el formulario de arranque (unos 10 minutos).",
    limite: 3,
  },
  montando: { estrategia: "Aviso de avance cada semana.", mensaje: "Hola {nombre}, te cuento el avance de la semana en {empresa}: ", limite: 14 },
  sin_uso: {
    estrategia: "Llamada de acompañamiento: entrar juntos la primera vez.",
    mensaje: "Hola {nombre}, vi que todavía no han entrado a la app. ¿Agendamos 15 minutos y hacemos juntos el primer registro de {empresa}?",
    limite: 3,
  },
  activo: {
    estrategia: "Al mes de uso, pedir un referido.",
    mensaje: "Hola {nombre}, ya llevan un mes con la app. ¿Conoces a alguien con el mismo problema que tenía {empresa}?",
    limite: 30,
  },
  en_riesgo: { estrategia: "Rescate: llamar, no escribir. Preguntar qué cambió y qué les estorba.", mensaje: null, limite: 2 },
};

/** El mensaje con el nombre de pila y la empresa; si falta la empresa, «tu negocio». */
export function mensajeDe(plantilla: string | null, d: { nombre?: string | null; empresa?: string | null }): string | null {
  if (!plantilla) return null;
  const nombre = d.nombre?.trim().split(/\s+/)[0] || "";
  return plantilla
    .replaceAll("{nombre}", nombre)
    .replaceAll("Hola , ", "Hola, ")
    .replaceAll("{empresa}", d.empresa?.trim() || "tu negocio");
}

export type Frio = "al_dia" | "enfriando" | "vencido";

/**
 * Se enfría el día antes del límite (o al 70 % en los límites largos: a los 10
 * de 14, no a los 13); al llegar al límite, vencido. Sin límite, siempre al día.
 */
export function frio(dias: number, limite: number | null): Frio {
  if (!limite) return "al_dia";
  if (dias >= limite) return "vencido";
  return dias > 0 && dias >= Math.min(limite - 1, Math.ceil(limite * 0.7)) ? "enfriando" : "al_dia";
}

/** Para ordenar una columna: lo más atrasado arriba; las etapas sin límite, al final por antigüedad. */
export const urgencia = (dias: number, limite: number | null) => (limite ? dias / limite : -1 / (dias + 1));

/** Días enteros transcurridos desde `desde`. */
export function diasDesde(desde: string | Date | null, ahora = new Date()): number {
  if (!desde) return 0;
  const t = new Date(desde).getTime();
  return Number.isNaN(t) ? 0 : Math.max(0, Math.floor((ahora.getTime() - t) / 864e5));
}
