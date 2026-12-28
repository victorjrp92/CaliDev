/**
 * Listas de Finanzas que usan a la vez el servidor y los formularios del
 * navegador (sin base de datos). Las categorías son sugerencias: se puede
 * escribir otra y queda tal cual. Hechas a partir de las de SeiriLegal
 * (fijo/variable) y ServiNomic (costos fijos con plazo), con los gastos
 * reales de Calidev (7-dic-2026).
 */
export const TIPOS_GASTO = ["fijo", "variable"] as const;
export type TipoGasto = (typeof TIPOS_GASTO)[number];
export const NOMBRE_TIPO_GASTO: Record<TipoGasto, string> = { fijo: "Fijo", variable: "Variable" };

export const CATEGORIAS_GASTO: Record<TipoGasto, readonly string[]> = {
  fijo: [
    "Software y suscripciones",
    "Hosting e infraestructura",
    "Dominios y correo",
    "Equipo y honorarios fijos",
    "Contador y trámites",
    "Arriendo y cowork",
    "Internet y teléfono",
    "Seguros",
    "Bancos y comisiones",
  ],
  variable: [
    "IA y APIs por uso",
    "Publicidad",
    "Freelancers y subcontratos",
    "Equipos y hardware",
    "Formación",
    "Viajes y desplazamientos",
    "Comidas y representación",
    "Comisiones de pago",
    "Comisiones de venta",
    "Impuestos",
    "Otros",
  ],
};

/** Lo que se repite: un costo fijo (arriendo, contador) o una suscripción a una herramienta (Vercel, Claude). */
export const CLASES_RECURRENTE = ["fijo", "suscripcion"] as const;
export type ClaseRecurrente = (typeof CLASES_RECURRENTE)[number];
export const NOMBRE_CLASE: Record<ClaseRecurrente, string> = { fijo: "Gasto fijo", suscripcion: "Suscripción" };

export const FRECUENCIAS = ["mensual", "anual"] as const;
export type Frecuencia = (typeof FRECUENCIAS)[number];
export const NOMBRE_FRECUENCIA: Record<Frecuencia, string> = { mensual: "Mensual", anual: "Anual" };

/** Con qué se paga un gasto. */
export const METODOS_PAGO = ["tarjeta", "transferencia", "debito", "efectivo"] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];
export const NOMBRE_METODO_PAGO: Record<MetodoPago, string> = { tarjeta: "Tarjeta", transferencia: "Transferencia", debito: "Débito automático", efectivo: "Efectivo" };

/** Ingresos que no son un cobro del CRM (los cobros a clientes ya viven en Cobros). */
export const CATEGORIAS_INGRESO = [
  "Desarrollo a medida",
  "Consultoría y estrategia",
  "Sesiones de dirección",
  "Contenido y patrocinios",
  "Reembolsos",
  "Intereses y rendimientos",
  "Otros",
] as const;

/** Métodos con que entra un ingreso manual. */
export const METODOS_INGRESO = ["transferencia", "efectivo", "tarjeta", "plataforma"] as const;
export type MetodoIngreso = (typeof METODOS_INGRESO)[number];
export const NOMBRE_METODO_INGRESO: Record<MetodoIngreso, string> = { transferencia: "Transferencia", efectivo: "Efectivo", tarjeta: "Tarjeta", plataforma: "Plataforma (Stripe, PayPal…)" };

/* ---------- Periodos de un recurrente: funciones puras ---------- */

const pad = (n: number) => String(n).padStart(2, "0");
const ultimoDiaDe = (anio: number, mes: number) => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

/** El día `dia` del mes `AAAA-MM`; si el mes es más corto (31 en febrero), su último día. */
export function fechaEnMes(periodo: string, dia: number): string {
  const [a, m] = periodo.split("-").map(Number);
  return `${periodo}-${pad(Math.min(dia, ultimoDiaDe(a, m)))}`;
}

export function mesSiguiente(periodo: string, n = 1): string {
  const [a, m] = periodo.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}

export type Calendario = { frecuencia: Frecuencia; dia: number; mes: number | null; inicio: string; fin: string | null };

/** Cuánto pesa al mes: una anual, la doceava parte. */
export const mensualEquivalente = (valor: number, frecuencia: Frecuencia) => Math.round((frecuencia === "anual" ? valor / 12 : valor) * 100) / 100;

/** Como mucho se ponen al día 24 periodos hacia atrás: un inicio mal escrito (2002) no apunta 300 gastos. */
export const MAX_ATRASO = 24;

/**
 * Los periodos (`AAAA-MM`) en que toca el cargo, desde el inicio hasta `hoy`
 * incluido, sin pasar del fin: mensual, cada mes; anual, solo el mes `mes`.
 * La fecha del cargo es el `dia` de ese mes; uno que aún no llegó no cuenta.
 */
export function periodosDebidos(c: Calendario, hoy: string): string[] {
  const fuera: string[] = [];
  const ultimo = hoy.slice(0, 7);
  for (let p = c.inicio.slice(0, 7); p <= ultimo; p = mesSiguiente(p)) {
    if (c.frecuencia === "anual" && Number(p.slice(5, 7)) !== c.mes) continue;
    const f = fechaEnMes(p, c.dia);
    if (f < c.inicio || f > hoy || (c.fin && f > c.fin)) continue;
    fuera.push(p);
  }
  return fuera.slice(-MAX_ATRASO);
}

/** La próxima fecha de cargo después de `hoy` (o null si ya terminó). */
export function proximoCargo(c: Calendario, hoy: string): string | null {
  let p = (hoy > c.inicio ? hoy : c.inicio).slice(0, 7);
  for (let i = 0; i < 25; i++, p = mesSiguiente(p)) {
    if (c.frecuencia === "anual" && Number(p.slice(5, 7)) !== c.mes) continue;
    const f = fechaEnMes(p, c.dia);
    if (f <= hoy || f < c.inicio) continue;
    return c.fin && f > c.fin ? null : f;
  }
  return null;
}
