/**
 * Límites del descuento del vendedor (spec-vendedor §2.1), sin base de datos:
 * los usan a la vez el servidor (descuentos.ts) y el formulario del navegador.
 */
export const DESCUENTO_RECOMENDADO = 15;
export const DESCUENTO_TOPE = 20;

export const MOTIVOS_DESCUENTO = {
  cliente_grande: "Cliente grande",
  permanencia: "Permanencia larga",
  contado: "Pago de contado",
  referido: "Referido",
  otro: "Otro",
} as const;
export type MotivoDescuento = keyof typeof MOTIVOS_DESCUENTO;

/** Franja que ve el vendedor: verde hasta lo recomendado, amarilla hasta el tope, roja (a Aprobaciones) por encima. */
export function franjaDescuento(pct: number): "recomendado" | "alto" | "aprobacion" {
  return pct <= DESCUENTO_RECOMENDADO ? "recomendado" : pct <= DESCUENTO_TOPE ? "alto" : "aprobacion";
}

export const conDescuento = (lista: number, pct: number) => Math.round(lista * (1 - pct / 100) * 100) / 100;
