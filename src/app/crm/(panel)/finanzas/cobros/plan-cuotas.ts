import type { Moneda } from "@/lib/crm/dinero";
import { numeroDe } from "../constantes";

/** Una cuota libre (pendiente y sin acuerdo) que se puede renegociar. */
export type CobroLibre = { id: number; descripcion: string; valor: number; moneda: Moneda; vence_at: string };
/** Un cliente con sus cuotas libres; `persona` y `correo` son a quien le llega el enlace. */
export type ClienteAcuerdo = { empresa_id: number; empresa: string; persona: string | null; correo: string | null; cobros: CobroLibre[] };
/** Una cuota del plan tal como está en los campos: valor y fecha escritos. */
export type CuotaEditable = { valor: string; vence: string };
export type ModoRecargo = "ninguno" | "valor" | "pct";

export const MAX_CUOTAS = 24;
export const DIAS_PRIMERA_CUOTA = 30;

/** El mismo redondeo del servidor: pesos enteros; euros y dólares a 2 decimales. */
export const redondear = (n: number, moneda: Moneda) => (moneda === "COP" ? Math.round(n) : Math.round(n * 100) / 100);

/** Suma con redondeo a centavos, para que 0,1 + 0,2 sea 0,3. */
export const sumar = (xs: number[]) => Math.round(xs.reduce((s, x) => s + x, 0) * 100) / 100;

/** «AAAA-MM-DD» más `n` días de calendario. */
export const sumarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** La fecha de la cuota `i` (0 = la primera): el mismo día `i` meses después; si ese mes no tiene el día, su último día. */
export function fechaDeCuota(primera: string, i: number): string {
  const [a, m, d] = primera.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + i + 1, 0)).getUTCDate();
  const x = new Date(Date.UTC(a, m - 1 + i, Math.min(d, ultimo)));
  return x.toISOString().slice(0, 10);
}

/** Partes iguales: COP en enteros, EUR/USD en centavos; lo que sobra o falta del redondeo va a la última. */
export function repartir(total: number, n: number, moneda: Moneda): number[] {
  const u = moneda === "COP" ? 1 : 100;
  const t = Math.round(total * u);
  const base = Math.round(t / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? t - base * (n - 1) : base) / u);
}

/** El plan armado: `n` cuotas iguales desde `primera`, una por mes. */
export function armarPlan(total: number, n: number, primera: string, moneda: Moneda): CuotaEditable[] {
  if (!primera || n < 1) return [];
  return repartir(total, n, moneda).map((v, i) => ({ valor: String(v), vence: fechaDeCuota(primera, i) }));
}

/** El recargo en dinero: un valor tal cual, o un porcentaje de lo pendiente. Sin número válido, cero. */
export function recargoDe(pendiente: number, modo: ModoRecargo, texto: string, moneda: Moneda): number {
  const x = numeroDe(texto);
  if (modo === "ninguno" || x === null) return 0;
  return modo === "pct" ? redondear((pendiente * Math.min(x, 100)) / 100, moneda) : x;
}

/** El número de cuotas escrito → entero de 1 a 24, o null. */
export function cuotasDe(texto: string): number | null {
  const n = Number(texto);
  return Number.isInteger(n) && n >= 1 && n <= MAX_CUOTAS ? n : null;
}

/** Todo lo derivado de lo que está marcado: moneda, pendiente, recargo, total y número de cuotas. */
export function calcularAcuerdo(clientes: ClienteAcuerdo[], f: { empresa: string; sel: number[]; modo: ModoRecargo; recargo: string; n: string }) {
  const cliente = clientes.find((c) => String(c.empresa_id) === f.empresa) ?? null;
  const marcadas = cliente?.cobros.filter((c) => f.sel.includes(c.id)) ?? [];
  const moneda: Moneda = marcadas[0]?.moneda ?? cliente?.cobros[0]?.moneda ?? "COP";
  const pendiente = sumar(marcadas.map((c) => c.valor));
  const recargo = recargoDe(pendiente, f.modo, f.recargo, moneda);
  const total = Math.round((pendiente + recargo) * 100) / 100;
  return { cliente, marcadas, moneda, pendiente, recargo, total, n: cuotasDe(f.n) };
}

/** Al elegir cliente van marcadas todas sus cuotas de la moneda de la primera (no se mezclan monedas). */
export function seleccionInicial(cliente: ClienteAcuerdo | null | undefined): number[] {
  const m = cliente?.cobros[0]?.moneda;
  return cliente ? cliente.cobros.filter((c) => c.moneda === m).map((c) => c.id) : [];
}

/** Lo que está mal en el plan escrito (valores, fechas, suma), o null si se puede enviar. */
export function errorDelPlan(plan: CuotaEditable[], hoy: string, total: number): string | null {
  if (!plan.length) return "Arma el plan: elige cuántas cuotas y cuándo vence la primera.";
  const valores = plan.map((p) => numeroDe(p.valor));
  if (valores.some((v) => v === null)) return "Cada cuota lleva un valor mayor que cero, sin puntos de miles.";
  for (let i = 0; i < plan.length; i++) {
    if (!plan[i].vence) return `La cuota ${i + 1} no tiene fecha.`;
    if (plan[i].vence < hoy) return `La cuota ${i + 1} no puede vencer antes de hoy.`;
    if (i > 0 && plan[i].vence <= plan[i - 1].vence) return `La cuota ${i + 1} debe vencer después de la ${i}.`;
  }
  return Math.abs(sumar(valores as number[]) - total) > 0.009 ? "Las cuotas no suman el total: ajusta los valores o reparte de nuevo." : null;
}
