import { esMotivoPerdida, MOTIVOS_PERDIDA } from "./listas-venta";

/**
 * Etapas del pipeline de Ventas. Puro: sin base, para que la UI, la API y el
 * backfill usen las mismas reglas.
 *
 * Desde el 6-dic-2026 siguen las llamadas, no un embudo genérico (Victor):
 * quién nos escribió, de quién tenemos el correo, quién tuvo la 1.ª llamada y
 * no la 2.ª, quién tuvo la 2.ª y no contrató. Cada etapa tiene su estrategia
 * de comunicación y su límite de días en `etapas-guia.ts`.
 */
export const ETAPAS = [
  "nuevo",
  "con_correo",
  "llamada1_agendada",
  "llamada1_hecha",
  "llamada2_agendada",
  "llamada2_hecha",
  "propuesta",
  "ganado",
  "perdido",
  "pausa",
] as const;

export type Etapa = (typeof ETAPAS)[number];

export const ETAPAS_ABIERTAS: Etapa[] = ["nuevo", "con_correo", "llamada1_agendada", "llamada1_hecha", "llamada2_agendada", "llamada2_hecha", "propuesta"];
export const ETAPAS_CERRADAS: Etapa[] = ["ganado", "perdido", "pausa"];

export const NOMBRE_ETAPA: Record<Etapa, string> = {
  nuevo: "Nuevo contacto",
  con_correo: "Con correo",
  llamada1_agendada: "1.ª llamada agendada",
  llamada1_hecha: "1.ª llamada hecha",
  llamada2_agendada: "2.ª llamada agendada",
  llamada2_hecha: "2.ª hecha · sin propuesta",
  propuesta: "Propuesta enviada",
  ganado: "Ganado",
  perdido: "Perdido",
  pausa: "En pausa",
};

/**
 * Las etapas de antes del 6-dic-2026. Siguen en `crm_etapas_historial` (no se
 * reescribe: es el registro de lo que pasó) y pueden llegar en aprobaciones
 * pendientes o en llamadas de agentes viejos. `diagnostico_hecho` no dice si
 * fue la 1.ª o la 2.ª llamada: queda en la 1.ª y el backfill la avanza si las
 * citas dicen que ya hubo 2.ª.
 */
export const ETAPA_ANTERIOR: Record<string, Etapa> = {
  lead: "nuevo",
  calificado: "con_correo",
  diagnostico_agendado: "llamada1_agendada",
  diagnostico_hecho: "llamada1_hecha",
  negociacion: "propuesta",
};

const NOMBRE_ANTERIOR: Record<string, string> = {
  lead: "Lead",
  calificado: "Calificado",
  diagnostico_agendado: "Diagnóstico agendado",
  diagnostico_hecho: "Diagnóstico hecho",
  negociacion: "Negociación",
};

export const esEtapa = (e: unknown): e is Etapa => typeof e === "string" && (ETAPAS as readonly string[]).includes(e);
export const estaAbierta = (e: Etapa) => ETAPAS_ABIERTAS.includes(e);
export const posicion = (e: Etapa) => ETAPAS_ABIERTAS.indexOf(e);

/** Una etapa actual o de antes → la actual; cualquier otra cosa se devuelve tal cual para que la validación la rechace. */
export const normalizarEtapa = (e: unknown): unknown => (typeof e === "string" && e in ETAPA_ANTERIOR ? ETAPA_ANTERIOR[e] : e);

/** Nombre para mostrar, también de las etapas de antes que quedan en el historial. */
export const nombreEtapa = (e: string | null | undefined): string =>
  !e ? "" : esEtapa(e) ? NOMBRE_ETAPA[e] : (NOMBRE_ANTERIOR[e] ?? e);

export type CambioEtapa = {
  a: Etapa;
  proximoPaso?: string | null;
  proximoPasoAt?: string | null;
  /** Clave de MOTIVOS_PERDIDA (listas-venta.ts); `motivoPerdida` es el detalle, obligatorio con «otro». */
  motivoPerdidaClave?: string | null;
  motivoPerdida?: string | null;
};

/**
 * Lo que exige un cambio de etapa, antes de tocar la base. Devuelve el
 * problema en palabras o null si se puede. La base repite las dos últimas
 * reglas con CHECK: esto es para que el error diga cómo arreglarlo.
 */
export function problemaDeCambio(c: CambioEtapa): { mensaje: string; campo: string } | null {
  if (!esEtapa(c.a)) return { mensaje: `Etapa desconocida. Usa una de: ${ETAPAS.join(", ")}.`, campo: "etapa" };
  if (c.a === "perdido") {
    if (!esMotivoPerdida(c.motivoPerdidaClave)) {
      return { mensaje: `Para marcarla perdida elige el motivo: ${Object.keys(MOTIVOS_PERDIDA).join(", ")}.`, campo: "motivo_perdida_clave" };
    }
    if (c.motivoPerdidaClave === "otro" && !c.motivoPerdida?.trim()) {
      return { mensaje: "Con motivo «otro», escribe cuál en motivo_perdida.", campo: "motivo_perdida" };
    }
  }
  if (estaAbierta(c.a)) {
    if (!c.proximoPaso?.trim()) return { mensaje: "Una oportunidad abierta necesita un próximo paso.", campo: "proximo_paso" };
    if (!c.proximoPasoAt || Number.isNaN(Date.parse(c.proximoPasoAt))) {
      return { mensaje: "El próximo paso necesita fecha (AAAA-MM-DD o ISO).", campo: "proximo_paso_at" };
    }
  }
  return null;
}

/**
 * Etapa del panel viejo de leads (lib/seguimiento/personas.ts) → etapa del CRM.
 * Ese panel ya distingue la 1.ª de la 2.ª cita por las citas reservadas: aquí
 * solo se traduce. «Por invitar» con correo ya es «Con correo».
 */
const DESDE_LEGADO: Record<string, Etapa> = {
  "por-invitar": "nuevo",
  "esperando-hora-1": "con_correo",
  "cita-1": "llamada1_agendada",
  "por-invitar-2": "llamada1_hecha",
  "esperando-hora-2": "llamada1_hecha",
  "cita-2": "llamada2_agendada",
  "por-proponer": "llamada2_hecha",
  propuesta: "propuesta",
  ganado: "ganado",
  perdido: "perdido",
  pausa: "pausa",
};

export function etapaDesdeLegado(e: string, d: { tieneCorreo?: boolean } = {}): Etapa {
  const etapa = DESDE_LEGADO[e] ?? "nuevo";
  return etapa === "nuevo" && d.tieneCorreo ? "con_correo" : etapa;
}

/**
 * El backfill solo avanza etapas, nunca retrocede lo que alguien movió en el
 * CRM, y nunca cierra: ganado, perdido y pausa los decide un humano.
 */
export function avanceAutomatico(actual: Etapa, propuesta: Etapa): Etapa | null {
  if (!estaAbierta(actual) || !estaAbierta(propuesta)) return null;
  return posicion(propuesta) > posicion(actual) ? propuesta : null;
}
