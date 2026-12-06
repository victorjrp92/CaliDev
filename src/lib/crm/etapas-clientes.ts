/**
 * Etapas de un cliente después de ganar (Victor, 6-dic-2026): contrató y no
 * arrancó, montando, entregado sin uso, activo, en riesgo. No se guardan: se
 * calculan del proyecto, su arranque y el uso que reporta la instalación
 * (`crm_uso_diario`). Puro.
 */
export const ETAPAS_CLIENTE = ["sin_arrancar", "montando", "sin_uso", "activo", "en_riesgo"] as const;
export type EtapaCliente = (typeof ETAPAS_CLIENTE)[number];

export const NOMBRE_ETAPA_CLIENTE: Record<EtapaCliente, string> = {
  sin_arrancar: "Contrató, sin arrancar",
  montando: "Montando",
  sin_uso: "Entregado sin uso",
  activo: "Activo",
  en_riesgo: "En riesgo",
};

/** Sin una sola sesión en esta ventana, un cliente que ya usaba pasa a «en riesgo». */
export const DIAS_SIN_USO_RIESGO = 7;

export type DatosCliente = {
  estado: "arranque" | "activo" | "pausado" | "cerrado";
  /** El cliente envió el formulario de arranque. */
  arranqueEnviado: boolean;
  /** Sesiones por día de los últimos 7 días, el más viejo primero; null si la instalación nunca ha reportado. */
  uso7: number[] | null;
  /** Sesiones desde siempre. */
  usoTotal: number;
};

/**
 * La etapa del cliente, o null si ya no se le hace seguimiento (cerrado).
 * Sin reportes de uso no se puede decir «sin uso»: un proyecto activo que
 * nunca reportó cuenta como activo, y la UI marca «uso sin medir».
 */
export function etapaCliente(d: DatosCliente): EtapaCliente | null {
  if (d.estado === "cerrado") return null;
  if (d.estado === "arranque") return d.arranqueEnviado ? "montando" : "sin_arrancar";
  if (d.estado === "pausado") return "en_riesgo";
  if (d.uso7 === null) return "activo";
  if (d.usoTotal === 0) return "sin_uso";
  return d.uso7.some((n) => n > 0) ? "activo" : "en_riesgo";
}
