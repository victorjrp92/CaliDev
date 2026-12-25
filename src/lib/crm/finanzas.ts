import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { aCop, aEur } from "./dinero";
import { exigir } from "./guardia";
import { META } from "./hoy";
import { costoFijoMensual, listarRecurrentes } from "./recurrentes";
import { copPor, tasasDelDia } from "./tasas";

/**
 * Resumen de finanzas (spec §4 y §8) y exportación para el contador.
 *
 * - MRR: suma de `valor_mensual` de las suscripciones activas que ya empezaron
 *   en el mes mirado (inicio ≤ su último día), en pesos con la tasa de hoy (si
 *   no hay tasa, solo suma las de pesos y lo dice).
 * - Ingreso del mes: cobros pagados en el mes calendario de Colombia, con la
 *   tasa guardada del día del pago. No se recalcula nunca.
 * - Otros ingresos (7-dic-2026): lo que entra sin ser un cobro (crm_ingresos)
 *   suma también al ingreso del mes, a la meta y al margen de su cliente.
 * - Gastos: solo los apuntados (un mes omitido de una suscripción no suma),
 *   partidos en fijos y variables y por categoría.
 * - Costo fijo mensual: lo que pesan al mes los fijos y suscripciones activos
 *   (una anual, la doceava parte); la cobertura dice qué parte paga el ingreso.
 * - Margen por cliente: lo cobrado en el mes menos sus gastos imputados.
 */
export type Partida = { categoria: string; tipo: "fijo" | "variable" | "ingreso"; total_cop: number; n: number };
export type Renovacion = { id: number; proveedor: string; concepto: string; fecha: string; valor: string; moneda: "COP" | "EUR" | "USD"; frecuencia: "mensual" | "anual" };
export type MargenCliente = { empresa_id: number; empresa: string; mrr_cop: number; ingreso_mes_cop: number; gastos_mes_cop: number; margen_cop: number };

export type Resumen = {
  mes: string;
  mrr_cop: number;
  mrr_completo: boolean;
  suscripciones_activas: number;
  ingreso_mes_cop: number;
  ingreso_mes_eur: number;
  cobros_pagados_mes: number;
  por_cobrar_cop: number;
  mora: { cobros: number; total_cop: number };
  ingreso_cobros_cop: number;
  ingreso_otros_cop: number;
  otros_ingresos_mes: number;
  gastos_mes_cop: number;
  gastos_fijos_mes_cop: number;
  gastos_variables_mes_cop: number;
  gastos_por_categoria: Partida[];
  ingresos_por_categoria: Partida[];
  costo_fijo: { total_cop: number; fijos_cop: number; suscripciones_cop: number; completo: boolean; cuantos: number };
  /** Ingreso del mes ÷ costo fijo mensual (1 = los cubre justo); null sin fijos. */
  cobertura_fijos: number | null;
  proximas_renovaciones: Renovacion[];
  resultado_mes_cop: number;
  margen: MargenCliente[];
  meta: { ingreso_mes_cop: number; mes: string; avance: number; meses_restantes: number };
};

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Límites UTC del mes calendario de Colombia (UTC−5 todo el año). */
export function limitesMes(mes: string): { desde: string; hasta: string; primerDia: string; ultimoDia: string } {
  const [a, m] = mes.split("-").map(Number);
  const sig = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { desde: `${mes}-01T05:00:00Z`, hasta: `${sig}-01T05:00:00Z`, primerDia: `${mes}-01`, ultimoDia: `${mes}-${String(ultimo).padStart(2, "0")}` };
}

const mesDe = (v: unknown, ahora: Date) => {
  if (v == null || v === "") return diaColombia(null, ahora).dia.slice(0, 7);
  if (typeof v !== "string" || !MES.test(v)) throw new ErrorCrm(400, "campo_invalido", "mes: formato AAAA-MM.", "mes");
  return v;
};

const sumarDias = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

const mesesEntre = (a: string, b: string) => {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return (yb - ya) * 12 + (mb - ma);
};

export async function resumen(actor: Actor, f: { mes?: unknown } = {}, ahora = new Date()): Promise<Resumen> {
  exigir(actor, "finanzas:leer");
  const mes = mesDe(f.mes, ahora);
  const l = limitesMes(mes);
  const hoy = diaColombia(null, ahora).dia;

  const subs = (await sql<{ empresa_id: number; empresa: string; valor_mensual: string; moneda: "COP" | "EUR" | "USD" }>`
    SELECT s.empresa_id, e.nombre AS empresa, s.valor_mensual, s.moneda
    FROM crm_suscripciones s JOIN crm_empresas e ON e.id = s.empresa_id WHERE s.estado = 'activa' AND s.inicio <= ${l.ultimoDia}::date`).rows;
  let tasas: Awaited<ReturnType<typeof tasasDelDia>> | null = null;
  if (subs.some((s) => s.moneda !== "COP")) tasas = await tasasDelDia(hoy, {}, ahora).catch(() => null);
  const mrrDe = (s: (typeof subs)[number]) => (s.moneda === "COP" ? Number(s.valor_mensual) : tasas ? aCop(s.valor_mensual, copPor(s.moneda, tasas)) : 0);

  const pagados = (await sql<{ empresa_id: number; empresa: string; valor: string; tasa_cop: string; tasa_eur: string }>`
    SELECT c.empresa_id, e.nombre AS empresa, c.valor, c.tasa_cop, c.tasa_eur
    FROM crm_cobros c JOIN crm_empresas e ON e.id = c.empresa_id
    WHERE c.estado = 'pagado' AND c.pagado_at >= ${l.desde} AND c.pagado_at < ${l.hasta}`).rows;
  const pendientes = (await sql<{ valor: string; tasa_cop: string; vencido: boolean }>`
    SELECT valor, tasa_cop, vence_at < ${hoy}::date AS vencido FROM crm_cobros WHERE estado = 'pendiente'`).rows;
  const gastos = (await sql<{ empresa_id: number | null; empresa: string | null; valor: string; tasa_cop: string; tipo: "fijo" | "variable"; categoria: string | null }>`
    SELECT g.empresa_id, e.nombre AS empresa, g.valor, g.tasa_cop, g.tipo, g.categoria
    FROM crm_gastos g LEFT JOIN crm_empresas e ON e.id = g.empresa_id
    WHERE g.estado = 'apuntado' AND g.fecha >= ${l.primerDia}::date AND g.fecha <= ${l.ultimoDia}::date`).rows;
  const otros = (await sql<{ empresa_id: number | null; empresa: string | null; valor: string; tasa_cop: string; tasa_eur: string; categoria: string }>`
    SELECT i.empresa_id, e.nombre AS empresa, i.valor, i.tasa_cop, i.tasa_eur, i.categoria
    FROM crm_ingresos i LEFT JOIN crm_empresas e ON e.id = i.empresa_id
    WHERE i.fecha >= ${l.primerDia}::date AND i.fecha <= ${l.ultimoDia}::date`).rows;

  const suma = (xs: number[]) => Math.round(xs.reduce((t, x) => t + x, 0) * 100) / 100;
  const cobrosCop = suma(pagados.map((c) => aCop(c.valor, c.tasa_cop)));
  const otrosCop = suma(otros.map((i) => aCop(i.valor, i.tasa_cop)));
  const ingresoCop = suma([cobrosCop, otrosCop]);
  const gastosCop = suma(gastos.map((g) => aCop(g.valor, g.tasa_cop)));
  const partidas = (xs: { categoria: string; tipo: Partida["tipo"]; cop: number }[]): Partida[] => {
    const m = new Map<string, Partida>();
    for (const x of xs) {
      const k = `${x.tipo}·${x.categoria}`;
      const p = m.get(k) ?? { categoria: x.categoria, tipo: x.tipo, total_cop: 0, n: 0 };
      p.total_cop += x.cop;
      p.n += 1;
      m.set(k, p);
    }
    return [...m.values()].map((p) => ({ ...p, total_cop: Math.round(p.total_cop * 100) / 100 })).sort((a, b) => b.total_cop - a.total_cop);
  };
  const costoFijo = await costoFijoMensual(ahora);
  const renovaciones = (await listarRecurrentes(actor, ahora))
    .filter((x) => x.proximo && x.proximo <= sumarDias(hoy, 30))
    .sort((a, b) => a.proximo!.localeCompare(b.proximo!))
    .map((x) => ({ id: x.id, proveedor: x.proveedor, concepto: x.concepto, fecha: x.proximo!, valor: x.valor, moneda: x.moneda, frecuencia: x.frecuencia }));
  const mora = pendientes.filter((c) => c.vencido);

  const margen = new Map<number, MargenCliente>();
  const fila = (id: number, nombre: string) => {
    let m = margen.get(id);
    if (!m) margen.set(id, (m = { empresa_id: id, empresa: nombre, mrr_cop: 0, ingreso_mes_cop: 0, gastos_mes_cop: 0, margen_cop: 0 }));
    return m;
  };
  for (const s of subs) fila(s.empresa_id, s.empresa).mrr_cop += mrrDe(s);
  for (const c of pagados) fila(c.empresa_id, c.empresa).ingreso_mes_cop += aCop(c.valor, c.tasa_cop);
  for (const i of otros) if (i.empresa_id !== null) fila(i.empresa_id, i.empresa ?? "").ingreso_mes_cop += aCop(i.valor, i.tasa_cop);
  for (const g of gastos) if (g.empresa_id !== null) fila(g.empresa_id, g.empresa ?? "").gastos_mes_cop += aCop(g.valor, g.tasa_cop);
  for (const m of margen.values()) {
    for (const k of ["mrr_cop", "ingreso_mes_cop", "gastos_mes_cop"] as const) m[k] = Math.round(m[k] * 100) / 100;
    m.margen_cop = Math.round((m.ingreso_mes_cop - m.gastos_mes_cop) * 100) / 100;
  }

  return {
    mes,
    mrr_cop: suma(subs.map(mrrDe)),
    mrr_completo: !subs.some((s) => s.moneda !== "COP") || tasas !== null,
    suscripciones_activas: subs.length,
    ingreso_mes_cop: ingresoCop,
    ingreso_mes_eur: suma([...pagados, ...otros].map((c) => aEur(c.valor, c.tasa_cop, c.tasa_eur))),
    cobros_pagados_mes: pagados.length,
    ingreso_cobros_cop: cobrosCop,
    ingreso_otros_cop: otrosCop,
    otros_ingresos_mes: otros.length,
    por_cobrar_cop: suma(pendientes.map((c) => aCop(c.valor, c.tasa_cop))),
    mora: { cobros: mora.length, total_cop: suma(mora.map((c) => aCop(c.valor, c.tasa_cop))) },
    gastos_mes_cop: gastosCop,
    gastos_fijos_mes_cop: suma(gastos.filter((g) => g.tipo === "fijo").map((g) => aCop(g.valor, g.tasa_cop))),
    gastos_variables_mes_cop: suma(gastos.filter((g) => g.tipo !== "fijo").map((g) => aCop(g.valor, g.tasa_cop))),
    gastos_por_categoria: partidas(gastos.map((g) => ({ categoria: g.categoria ?? "Sin categoría", tipo: g.tipo, cop: aCop(g.valor, g.tasa_cop) }))),
    ingresos_por_categoria: partidas([
      ...pagados.map((c) => ({ categoria: "Cobros a clientes", tipo: "ingreso" as const, cop: aCop(c.valor, c.tasa_cop) })),
      ...otros.map((i) => ({ categoria: i.categoria, tipo: "ingreso" as const, cop: aCop(i.valor, i.tasa_cop) })),
    ]),
    costo_fijo: costoFijo,
    cobertura_fijos: costoFijo.total_cop > 0 ? Math.round((ingresoCop / costoFijo.total_cop) * 1000) / 1000 : null,
    proximas_renovaciones: renovaciones,
    resultado_mes_cop: Math.round((ingresoCop - gastosCop) * 100) / 100,
    margen: [...margen.values()].sort((a, b) => b.margen_cop - a.margen_cop || b.mrr_cop - a.mrr_cop),
    meta: {
      ingreso_mes_cop: META.ingresoMesCop,
      mes: META.mes,
      avance: Math.round((ingresoCop / META.ingresoMesCop) * 1000) / 1000,
      meses_restantes: Math.max(0, mesesEntre(diaColombia(null, ahora).dia.slice(0, 7), META.mes)),
    },
  };
}

/* ---------- Exportación para el contador ---------- */

// «categoria» y «clase» van al final para no mover las columnas que el contador ya conoce.
const COLUMNAS = ["tipo", "fecha", "empresa", "concepto", "descripcion", "moneda", "valor", "tasa_cop", "valor_cop", "tasa_eur", "valor_eur", "metodo", "recibo", "categoria", "clase"] as const;

/** Número con coma decimal y sin separador de miles (lo que abre bien un Excel en español). */
const num = (v: number | string, dec = 2) => Number(v).toFixed(dec).replace(".", ",");
const celda = (v: string | null) => {
  const t = v ?? "";
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/**
 * CSV de un mes (por defecto el en curso): cobros pagados por fecha de pago,
 * otros ingresos y gastos apuntados por su fecha (un mes omitido no sale). `;` como separador, coma decimal y BOM
 * UTF-8 para que Excel lo abra con tildes.
 */
export async function exportarCsv(actor: Actor, f: { mes?: unknown } = {}, ahora = new Date()): Promise<{ nombre: string; csv: string }> {
  exigir(actor, "finanzas:leer");
  const mes = mesDe(f.mes, ahora);
  const l = limitesMes(mes);
  const cobros = (await sql<{ fecha: string; empresa: string; concepto: string; descripcion: string | null; moneda: string; valor: string; tasa_cop: string; tasa_eur: string; metodo: string; recibo: string | null }>`
    SELECT to_char(c.pagado_at AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS fecha, e.nombre AS empresa, c.concepto, c.descripcion,
      c.moneda, c.valor, c.tasa_cop, c.tasa_eur, c.metodo, p.receipt_number AS recibo
    FROM crm_cobros c JOIN crm_empresas e ON e.id = c.empresa_id LEFT JOIN payment_links p ON p.id = c.payment_link_id
    WHERE c.estado = 'pagado' AND c.pagado_at >= ${l.desde} AND c.pagado_at < ${l.hasta}
    ORDER BY c.pagado_at, c.id`.catch(async (e) => {
      // Sin la tabla payment_links (base nueva) se exporta sin número de recibo.
      if ((e as { code?: string }).code !== "42P01") throw e;
      return sql<{ fecha: string; empresa: string; concepto: string; descripcion: string | null; moneda: string; valor: string; tasa_cop: string; tasa_eur: string; metodo: string; recibo: string | null }>`
        SELECT to_char(c.pagado_at AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS fecha, e.nombre AS empresa, c.concepto, c.descripcion,
          c.moneda, c.valor, c.tasa_cop, c.tasa_eur, c.metodo, NULL::text AS recibo
        FROM crm_cobros c JOIN crm_empresas e ON e.id = c.empresa_id
        WHERE c.estado = 'pagado' AND c.pagado_at >= ${l.desde} AND c.pagado_at < ${l.hasta}
        ORDER BY c.pagado_at, c.id`;
    })).rows;
  const gastos = (await sql<{ fecha: string; empresa: string | null; proveedor: string; concepto: string; moneda: string; valor: string; tasa_cop: string; tasa_eur: string; metodo: string | null; categoria: string | null; tipo: string }>`
    SELECT g.fecha::text AS fecha, e.nombre AS empresa, g.proveedor, g.concepto, g.moneda, g.valor, g.tasa_cop, g.tasa_eur, g.metodo, g.categoria, g.tipo
    FROM crm_gastos g LEFT JOIN crm_empresas e ON e.id = g.empresa_id
    WHERE g.estado = 'apuntado' AND g.fecha >= ${l.primerDia}::date AND g.fecha <= ${l.ultimoDia}::date ORDER BY g.fecha, g.id`).rows;
  const otros = (await sql<{ fecha: string; empresa: string | null; fuente: string; concepto: string; moneda: string; valor: string; tasa_cop: string; tasa_eur: string; metodo: string | null; categoria: string }>`
    SELECT i.fecha::text AS fecha, e.nombre AS empresa, i.fuente, i.concepto, i.moneda, i.valor, i.tasa_cop, i.tasa_eur, i.metodo, i.categoria
    FROM crm_ingresos i LEFT JOIN crm_empresas e ON e.id = i.empresa_id
    WHERE i.fecha >= ${l.primerDia}::date AND i.fecha <= ${l.ultimoDia}::date ORDER BY i.fecha, i.id`).rows;

  const lineas = [COLUMNAS.join(";")];
  for (const c of cobros) {
    lineas.push([
      "ingreso", c.fecha, celda(c.empresa), c.concepto, celda(c.descripcion), c.moneda, num(c.valor), num(c.tasa_cop, 4),
      num(aCop(c.valor, c.tasa_cop)), num(c.tasa_eur, 4), num(aEur(c.valor, c.tasa_cop, c.tasa_eur)), c.metodo, celda(c.recibo), "Cobros a clientes", "",
    ].join(";"));
  }
  for (const i of otros) {
    lineas.push([
      "ingreso", i.fecha, celda(i.empresa ?? i.fuente), celda(i.concepto), "", i.moneda, num(i.valor), num(i.tasa_cop, 4),
      num(aCop(i.valor, i.tasa_cop)), num(i.tasa_eur, 4), num(aEur(i.valor, i.tasa_cop, i.tasa_eur)), i.metodo ?? "", "", celda(i.categoria), "",
    ].join(";"));
  }
  for (const g of gastos) {
    lineas.push([
      "gasto", g.fecha, celda(g.empresa), celda(g.proveedor), celda(g.concepto), g.moneda, num(g.valor), num(g.tasa_cop, 4),
      num(aCop(g.valor, g.tasa_cop)), num(g.tasa_eur, 4), num(aEur(g.valor, g.tasa_cop, g.tasa_eur)), g.metodo ?? "", "", celda(g.categoria), g.tipo,
    ].join(";"));
  }
  return { nombre: `calidev-finanzas-${mes}.csv`, csv: `﻿${lineas.join("\r\n")}\r\n` };
}
