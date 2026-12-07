import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { auditar } from "./auditoria";
import { METODOS_INGRESO, type MetodoIngreso } from "./categorias-finanzas";
import { aCop, dia, type Moneda, moneda, monto } from "./dinero";
import { empresaOpcional, fechaPasada, txt, txtOpcional } from "./gastos";
import { exigir } from "./guardia";
import { copPor, tasasDelDia } from "./tasas";

/**
 * Otros ingresos (7-dic-2026): lo que entra y no es un cobro del CRM, como un
 * desarrollo a medida pagado aparte, una consultoría, un patrocinio o un
 * reembolso. Los cobros a clientes siguen en `crm_cobros` (Stripe, mora,
 * recordatorios); Finanzas suma las dos fuentes en «Ingreso del mes».
 * Lleva la tasa de su fecha, igual que un gasto.
 */
export type Ingreso = {
  id: number;
  fecha: string;
  fuente: string;
  concepto: string;
  categoria: string;
  valor: string;
  moneda: Moneda;
  tasa_eur: string;
  tasa_cop: string;
  metodo: MetodoIngreso | null;
  empresa_id: number | null;
  empresa: string | null;
  notas: string | null;
  created_at: string;
  valor_cop: number;
};

async function filas(f: { id?: number; desde?: string | null; hasta?: string | null }): Promise<Ingreso[]> {
  const r = await sql<Omit<Ingreso, "valor_cop">>`
    SELECT i.id, i.fecha::text AS fecha, i.fuente, i.concepto, i.categoria, i.valor, i.moneda, i.tasa_eur, i.tasa_cop, i.metodo,
      i.empresa_id, e.nombre AS empresa, i.notas, i.created_at
    FROM crm_ingresos i LEFT JOIN crm_empresas e ON e.id = i.empresa_id
    WHERE (${f.id ?? null}::int IS NULL OR i.id = ${f.id ?? null})
      AND (${f.desde ?? null}::date IS NULL OR i.fecha >= ${f.desde ?? null}::date)
      AND (${f.hasta ?? null}::date IS NULL OR i.fecha <= ${f.hasta ?? null}::date)
    ORDER BY i.fecha DESC, i.id DESC LIMIT 1000`;
  return r.rows.map((i) => ({ ...i, valor_cop: aCop(i.valor, i.tasa_cop) }));
}

export async function listarIngresos(actor: Actor, f: { desde?: unknown; hasta?: unknown } = {}): Promise<Ingreso[]> {
  exigir(actor, "finanzas:leer");
  return filas({ desde: dia(f.desde, "desde"), hasta: dia(f.hasta, "hasta") });
}

function metodo(v: unknown): MetodoIngreso | null {
  if (v == null || v === "") return null;
  if (!(METODOS_INGRESO as readonly unknown[]).includes(v)) throw new ErrorCrm(400, "campo_invalido", `metodo: ${METODOS_INGRESO.join(", ")}.`, "metodo");
  return v as MetodoIngreso;
}

const tasasPedidas = (d: Record<string, unknown>) => ({ eur: monto(d.tasa_eur, "tasa_eur", { positivo: true }), usd: monto(d.tasa_usd, "tasa_usd", { positivo: true }) });

export async function crearIngreso(actor: Actor, d: Record<string, unknown>, ahora = new Date()): Promise<Ingreso> {
  exigir(actor, "finanzas:escribir");
  const fecha = fechaPasada(d.fecha, ahora, "un ingreso");
  const m = moneda(d.moneda ?? "COP");
  const v = {
    fuente: txt(d.fuente, "fuente"),
    concepto: txt(d.concepto, "concepto", 300),
    categoria: txt(d.categoria ?? "Otros", "categoria", 80),
    valor: monto(d.valor, "valor", { requerido: true, positivo: true })!,
    metodo: metodo(d.metodo),
    empresa_id: await empresaOpcional(d.empresa_id),
    notas: txtOpcional(d.notas, "notas"),
  };
  const t = await tasasDelDia(fecha, tasasPedidas(d), ahora);
  const r = await sql<{ id: number }>`
    INSERT INTO crm_ingresos (fecha, fuente, concepto, categoria, valor, moneda, tasa_eur, tasa_cop, metodo, empresa_id, notas, creado_por)
    VALUES (${fecha}, ${v.fuente}, ${v.concepto}, ${v.categoria}, ${v.valor}, ${m}, ${t.eur}, ${copPor(m, t)}, ${v.metodo}, ${v.empresa_id}, ${v.notas}, ${actor.usuario.id})
    RETURNING id`;
  const i = (await filas({ id: r.rows[0].id }))[0];
  await auditar(actor, "crear", "ingreso", i.id, null, { ...i, fuente_tasa: t.fuente });
  return i;
}

export async function editarIngreso(actor: Actor, id: number, d: Record<string, unknown>, ahora = new Date()): Promise<Ingreso> {
  exigir(actor, "finanzas:escribir");
  const i = (await filas({ id }))[0];
  if (!i) throw new ErrorCrm(404, "no_existe", `No hay ingreso ${id}.`);
  const n = {
    fecha: "fecha" in d ? fechaPasada(d.fecha, ahora, "un ingreso") : i.fecha,
    fuente: "fuente" in d ? txt(d.fuente, "fuente") : i.fuente,
    concepto: "concepto" in d ? txt(d.concepto, "concepto", 300) : i.concepto,
    categoria: "categoria" in d ? txt(d.categoria, "categoria", 80) : i.categoria,
    valor: "valor" in d ? monto(d.valor, "valor", { requerido: true, positivo: true })! : Number(i.valor),
    moneda: "moneda" in d ? moneda(d.moneda) : i.moneda,
    metodo: "metodo" in d ? metodo(d.metodo) : i.metodo,
    empresa_id: "empresa_id" in d ? await empresaOpcional(d.empresa_id) : i.empresa_id,
    notas: "notas" in d ? txtOpcional(d.notas, "notas") : i.notas,
  };
  let tasas = { eur: i.tasa_eur, cop: i.tasa_cop };
  if (n.fecha !== i.fecha || n.moneda !== i.moneda || "tasa_eur" in d || "tasa_usd" in d) {
    const t = await tasasDelDia(n.fecha, tasasPedidas(d), ahora);
    tasas = { eur: String(t.eur), cop: String(copPor(n.moneda, t)) };
  }
  await sql`
    UPDATE crm_ingresos SET fecha = ${n.fecha}, fuente = ${n.fuente}, concepto = ${n.concepto}, categoria = ${n.categoria}, valor = ${n.valor},
      moneda = ${n.moneda}, tasa_eur = ${tasas.eur}, tasa_cop = ${tasas.cop}, metodo = ${n.metodo}, empresa_id = ${n.empresa_id}, notas = ${n.notas}, updated_at = NOW()
    WHERE id = ${id}`;
  const despues = (await filas({ id }))[0];
  await auditar(actor, "editar", "ingreso", id, i, despues);
  return despues;
}

export async function borrarIngreso(actor: Actor, id: number): Promise<void> {
  exigir(actor, "finanzas:escribir");
  const i = (await filas({ id }))[0];
  if (!i) throw new ErrorCrm(404, "no_existe", `No hay ingreso ${id}.`);
  await sql`DELETE FROM crm_ingresos WHERE id = ${id}`;
  await auditar(actor, "borrar", "ingreso", id, i, null);
}
