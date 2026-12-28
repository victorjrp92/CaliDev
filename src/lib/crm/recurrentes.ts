import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { auditar } from "./auditoria";
import {
  CLASES_RECURRENTE, type ClaseRecurrente, FRECUENCIAS, type Frecuencia, type MetodoPago,
  fechaEnMes, mensualEquivalente, periodosDebidos, proximoCargo,
} from "./categorias-finanzas";
import { aCop, dia, type Moneda, moneda, monto } from "./dinero";
import { empresaOpcional, metodoPago, txt, txtOpcional } from "./gastos";
import { exigir } from "./guardia";
import { copPor, tasasDelDia } from "./tasas";

/**
 * Gastos fijos y suscripciones que Calidev paga (7-dic-2026). Patrón de
 * SeiriLegal (`dinero/recurrentes.ts`): se definen una vez y cada periodo cuyo
 * día ya llegó se apunta como gasto fijo normal, con la tasa de ESE día.
 *
 * - Idempotente por el índice único `crm_gastos (recurrente_id, periodo)`:
 *   dos puestas al día a la vez no duplican.
 * - Si nadie abrió Finanzas en un tiempo, la siguiente puesta al día apunta
 *   todos los periodos atrasados (como mucho 24).
 * - Mensual: cada mes el día `dia` (31 en un mes corto → su último día).
 *   Anual: el día `dia` del mes `mes`.
 * - `fin` (opcional) cierra lo que tiene plazo, como un crédito o un contrato
 *   a 12 meses (ServiNomic): deja de sumar solo, sin acordarse de apagarlo.
 * - Editar uno solo cambia lo que aún no se apuntó; lo apuntado se corrige
 *   gasto por gasto.
 */
export type Recurrente = {
  id: number;
  clase: ClaseRecurrente;
  proveedor: string;
  concepto: string;
  categoria: string;
  valor: string;
  moneda: Moneda;
  frecuencia: Frecuencia;
  dia: number;
  mes: number | null;
  inicio: string;
  fin: string | null;
  metodo: MetodoPago | null;
  empresa_id: number | null;
  empresa: string | null;
  activo: boolean;
  notas: string | null;
  created_at: string;
  /** Lo que pesa al mes en su moneda (una anual, la doceava parte). */
  mensual: number;
  proximo: string | null;
};

async function filas(id: number | null, hoy: string): Promise<Recurrente[]> {
  const r = await sql<Omit<Recurrente, "mensual" | "proximo">>`
    SELECT r.id, r.clase, r.proveedor, r.concepto, r.categoria, r.valor, r.moneda, r.frecuencia, r.dia, r.mes,
      r.inicio::text AS inicio, r.fin::text AS fin, r.metodo, r.empresa_id, e.nombre AS empresa, r.activo, r.notas, r.created_at
    FROM crm_gastos_recurrentes r LEFT JOIN crm_empresas e ON e.id = r.empresa_id
    WHERE (${id}::int IS NULL OR r.id = ${id})
    ORDER BY r.activo DESC, r.clase DESC, lower(r.proveedor), r.id`;
  return r.rows.map((x) => ({
    ...x,
    mensual: mensualEquivalente(Number(x.valor), x.frecuencia),
    proximo: x.activo ? proximoCargo(x, hoy) : null,
  }));
}

export async function listarRecurrentes(actor: Actor, ahora = new Date()): Promise<Recurrente[]> {
  exigir(actor, "finanzas:leer");
  return filas(null, diaColombia(null, ahora).dia);
}

export async function recurrentePorId(actor: Actor, id: number, ahora = new Date()): Promise<Recurrente> {
  exigir(actor, "finanzas:leer");
  const r = (await filas(id, diaColombia(null, ahora).dia))[0];
  if (!r) throw new ErrorCrm(404, "no_existe", `No hay gasto fijo ni suscripción ${id}.`);
  return r;
}

function entero(v: unknown, campo: string, min: number, max: number): number {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  if (!Number.isInteger(n) || (n as number) < min || (n as number) > max) throw new ErrorCrm(400, "campo_invalido", `${campo}: un número del ${min} al ${max}.`, campo);
  return n as number;
}

function clase(v: unknown): ClaseRecurrente {
  if (!(CLASES_RECURRENTE as readonly unknown[]).includes(v)) throw new ErrorCrm(400, "campo_invalido", "clase: fijo o suscripcion.", "clase");
  return v as ClaseRecurrente;
}

function frecuencia(v: unknown): Frecuencia {
  if (!(FRECUENCIAS as readonly unknown[]).includes(v)) throw new ErrorCrm(400, "campo_invalido", "frecuencia: mensual o anual.", "frecuencia");
  return v as Frecuencia;
}

/** Los campos ya validados; `previo` rellena lo que no viene (editar). */
async function leer(d: Record<string, unknown>, ahora: Date, previo?: Recurrente) {
  const has = (k: string) => !previo || k in d;
  const f = has("frecuencia") ? frecuencia(d.frecuencia ?? "mensual") : previo!.frecuencia;
  const inicio = has("inicio") ? dia(d.inicio, "inicio") ?? `${diaColombia(null, ahora).dia.slice(0, 7)}-01` : previo!.inicio;
  const fin = has("fin") ? dia(d.fin, "fin") : previo!.fin;
  if (fin && fin < inicio) throw new ErrorCrm(400, "campo_invalido", "fin: no puede ser antes del inicio.", "fin");
  const diaCargo = has("dia") ? entero(d.dia, "dia", 1, 31) : previo!.dia;
  let mes: number | null = null;
  if (f === "anual") mes = "mes" in d && d.mes != null && d.mes !== "" ? entero(d.mes, "mes", 1, 12) : previo?.mes ?? Number(inicio.slice(5, 7));
  return {
    clase: has("clase") ? clase(d.clase ?? "suscripcion") : previo!.clase,
    proveedor: has("proveedor") ? txt(d.proveedor, "proveedor") : previo!.proveedor,
    concepto: has("concepto") ? txt(d.concepto, "concepto", 300) : previo!.concepto,
    categoria: has("categoria") ? txt(d.categoria, "categoria", 80) : previo!.categoria,
    valor: has("valor") ? monto(d.valor, "valor", { requerido: true, positivo: true })! : Number(previo!.valor),
    moneda: has("moneda") ? moneda(d.moneda ?? "COP") : previo!.moneda,
    frecuencia: f,
    dia: diaCargo,
    mes,
    inicio,
    fin,
    metodo: has("metodo") ? metodoPago(d.metodo) : previo!.metodo,
    empresa_id: has("empresa_id") ? await empresaOpcional(d.empresa_id) : previo!.empresa_id,
    notas: has("notas") ? txtOpcional(d.notas, "notas") : previo!.notas,
    activo: "activo" in d ? d.activo === true || d.activo === "true" : previo?.activo ?? true,
  };
}

/** Da de alta un fijo o una suscripción y apunta en el acto lo que ya tocaba (el cargo de este mes si su día pasó). */
export async function crearRecurrente(actor: Actor, d: Record<string, unknown>, ahora = new Date()): Promise<{ recurrente: Recurrente; apuntados: number; errores: string[] }> {
  exigir(actor, "finanzas:escribir");
  const v = await leer(d, ahora);
  const r = await sql<{ id: number }>`
    INSERT INTO crm_gastos_recurrentes (clase, proveedor, concepto, categoria, valor, moneda, frecuencia, dia, mes, inicio, fin, metodo, empresa_id, activo, notas, creado_por)
    VALUES (${v.clase}, ${v.proveedor}, ${v.concepto}, ${v.categoria}, ${v.valor}, ${v.moneda}, ${v.frecuencia}, ${v.dia}, ${v.mes},
      ${v.inicio}, ${v.fin}, ${v.metodo}, ${v.empresa_id}, ${v.activo}, ${v.notas}, ${actor.usuario.id})
    RETURNING id`;
  const id = r.rows[0].id;
  await auditar(actor, "crear", "gasto_recurrente", id, null, v);
  const { apuntados, errores } = await ponerAlDia(ahora, id);
  return { recurrente: await recurrentePorId(actor, id, ahora), apuntados, errores };
}

/** Cambia valor, día, fin o lo pausa (`activo: false`). Lo ya apuntado no se toca. */
export async function editarRecurrente(actor: Actor, id: number, d: Record<string, unknown>, ahora = new Date()): Promise<Recurrente> {
  exigir(actor, "finanzas:escribir");
  const antes = await recurrentePorId(actor, id, ahora);
  const v = await leer(d, ahora, antes);
  await sql`
    UPDATE crm_gastos_recurrentes SET clase = ${v.clase}, proveedor = ${v.proveedor}, concepto = ${v.concepto}, categoria = ${v.categoria},
      valor = ${v.valor}, moneda = ${v.moneda}, frecuencia = ${v.frecuencia}, dia = ${v.dia}, mes = ${v.mes}, inicio = ${v.inicio},
      fin = ${v.fin}, metodo = ${v.metodo}, empresa_id = ${v.empresa_id}, activo = ${v.activo}, notas = ${v.notas}, updated_at = NOW()
    WHERE id = ${id}`;
  const despues = await recurrentePorId(actor, id, ahora);
  await auditar(actor, "editar", "gasto_recurrente", id, antes, despues);
  if (despues.activo) await ponerAlDia(ahora, id);
  return despues;
}

/**
 * Apunta los periodos debidos sin fila de todos los activos (o de uno). La
 * llaman Finanzas al abrirse y el cron diario; es barata si no hay nada que
 * apuntar (una consulta). Una tasa que no se consigue deja ese periodo para
 * la próxima vez y vuelve en `errores`; nunca tumba la página.
 */
export async function ponerAlDia(ahora = new Date(), soloId: number | null = null): Promise<{ apuntados: number; errores: string[] }> {
  const hoy = diaColombia(null, ahora).dia;
  const activos = (await sql<{ id: number; proveedor: string; concepto: string; categoria: string; valor: string; moneda: Moneda; frecuencia: Frecuencia; dia: number; mes: number | null; inicio: string; fin: string | null; metodo: string | null; empresa_id: number | null; creado_por: number | null; hechos: string[] | null }>`
    SELECT r.id, r.proveedor, r.concepto, r.categoria, r.valor, r.moneda, r.frecuencia, r.dia, r.mes, r.inicio::text AS inicio, r.fin::text AS fin,
      r.metodo, r.empresa_id, r.creado_por, (SELECT array_agg(g.periodo) FROM crm_gastos g WHERE g.recurrente_id = r.id) AS hechos
    FROM crm_gastos_recurrentes r
    WHERE r.activo AND r.inicio <= ${hoy}::date AND (${soloId}::int IS NULL OR r.id = ${soloId})`).rows;
  let apuntados = 0;
  const errores: string[] = [];
  for (const r of activos) {
    const hechos = new Set(r.hechos ?? []);
    for (const p of periodosDebidos(r, hoy).filter((x) => !hechos.has(x))) {
      const fecha = fechaEnMes(p, r.dia);
      try {
        const t = await tasasDelDia(fecha, {}, ahora);
        const ins = await sql<{ id: number }>`
          INSERT INTO crm_gastos (fecha, proveedor, concepto, valor, moneda, tasa_eur, tasa_cop, empresa_id, recurrente, tipo, categoria, metodo, recurrente_id, periodo, creado_por)
          VALUES (${fecha}, ${r.proveedor}, ${r.concepto}, ${r.valor}, ${r.moneda}, ${t.eur}, ${copPor(r.moneda, t)}, ${r.empresa_id}, TRUE, 'fijo',
            ${r.categoria}, ${r.metodo}, ${r.id}, ${p}, ${r.creado_por})
          ON CONFLICT (recurrente_id, periodo) WHERE recurrente_id IS NOT NULL DO NOTHING
          RETURNING id`;
        apuntados += ins.rows.length;
      } catch (e) {
        errores.push(`${r.proveedor} ${p}: ${(e as Error).message}`);
      }
    }
  }
  return { apuntados, errores };
}

/** Lo que cuestan al mes los fijos y suscripciones activos, en pesos con la tasa de hoy. */
export async function costoFijoMensual(ahora = new Date()): Promise<{ total_cop: number; fijos_cop: number; suscripciones_cop: number; completo: boolean; cuantos: number }> {
  const hoy = diaColombia(null, ahora).dia;
  const rs = (await sql<{ clase: ClaseRecurrente; valor: string; moneda: Moneda; frecuencia: Frecuencia; dia: number; mes: number | null; inicio: string; fin: string | null }>`
    SELECT clase, valor, moneda, frecuencia, dia, mes, inicio::text AS inicio, fin::text AS fin FROM crm_gastos_recurrentes
    WHERE activo AND (fin IS NULL OR fin >= ${hoy}::date)`).rows;
  let tasas: Awaited<ReturnType<typeof tasasDelDia>> | null = null;
  if (rs.some((r) => r.moneda !== "COP")) tasas = await tasasDelDia(hoy, {}, ahora).catch(() => null);
  const cop = (r: (typeof rs)[number]) => {
    const m = mensualEquivalente(Number(r.valor), r.frecuencia);
    return r.moneda === "COP" ? m : tasas ? aCop(m, copPor(r.moneda, tasas)) : 0;
  };
  const suma = (xs: number[]) => Math.round(xs.reduce((t, x) => t + x, 0) * 100) / 100;
  const fijos = suma(rs.filter((r) => r.clase === "fijo").map(cop));
  const subs = suma(rs.filter((r) => r.clase === "suscripcion").map(cop));
  return { total_cop: suma([fijos, subs]), fijos_cop: fijos, suscripciones_cop: subs, completo: !rs.some((r) => r.moneda !== "COP") || tasas !== null, cuantos: rs.length };
}
