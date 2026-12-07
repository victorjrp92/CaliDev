import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { auditar } from "./auditoria";
import { METODOS_PAGO, type MetodoPago, TIPOS_GASTO, type TipoGasto } from "./categorias-finanzas";
import { aCop, dia, type Moneda, moneda, monto } from "./dinero";
import { exigir } from "./guardia";
import { copPor, tasasDelDia } from "./tasas";

/**
 * Gastos (spec §4; completos el 7-dic-2026): proveedor, concepto y valor, con
 * la tasa de su fecha; tipo fijo o variable, categoría, medio de pago y nota.
 * `empresa_id` opcional imputa el gasto a un cliente para el margen.
 *
 * Los que vienen de un fijo o una suscripción (`recurrente_id`) se apuntan
 * solos (recurrentes.ts). Borrar uno no lo borra: lo deja `saltado` («omitido
 * este mes»), porque si no la siguiente puesta al día lo volvería a apuntar.
 * Un saltado no suma en ningún total.
 */
export type Gasto = {
  id: number;
  fecha: string;
  proveedor: string;
  concepto: string;
  valor: string;
  moneda: Moneda;
  tasa_eur: string;
  tasa_cop: string;
  empresa_id: number | null;
  empresa: string | null;
  recurrente: boolean;
  tipo: TipoGasto;
  categoria: string | null;
  metodo: MetodoPago | null;
  notas: string | null;
  recurrente_id: number | null;
  periodo: string | null;
  estado: "apuntado" | "saltado";
  creado_por: number | null;
  created_at: string;
  valor_cop: number;
};

type Filtro = { id?: number; desde?: string | null; hasta?: string | null; empresaId?: number | null; tipo?: TipoGasto | null; categoria?: string | null };

async function filas(f: Filtro): Promise<Gasto[]> {
  const r = await sql<Omit<Gasto, "valor_cop">>`
    SELECT g.id, g.fecha::text AS fecha, g.proveedor, g.concepto, g.valor, g.moneda, g.tasa_eur, g.tasa_cop, g.empresa_id,
      e.nombre AS empresa, g.recurrente, g.tipo, g.categoria, g.metodo, g.notas, g.recurrente_id, g.periodo, g.estado,
      g.creado_por, g.created_at
    FROM crm_gastos g LEFT JOIN crm_empresas e ON e.id = g.empresa_id
    WHERE (${f.id ?? null}::int IS NULL OR g.id = ${f.id ?? null})
      AND (${f.desde ?? null}::date IS NULL OR g.fecha >= ${f.desde ?? null}::date)
      AND (${f.hasta ?? null}::date IS NULL OR g.fecha <= ${f.hasta ?? null}::date)
      AND (${f.empresaId ?? null}::int IS NULL OR g.empresa_id = ${f.empresaId ?? null})
      AND (${f.tipo ?? null}::text IS NULL OR g.tipo = ${f.tipo ?? null})
      AND (${f.categoria ?? null}::text IS NULL OR g.categoria = ${f.categoria ?? null})
    ORDER BY g.fecha DESC, g.id DESC LIMIT 1000`;
  return r.rows.map((g) => ({ ...g, valor_cop: aCop(g.valor, g.tasa_cop) }));
}

export const gastoPorId = async (id: number) => (await filas({ id }))[0] ?? null;

export async function listarGastos(actor: Actor, f: { desde?: unknown; hasta?: unknown; empresaId?: number | null; tipo?: unknown; categoria?: unknown } = {}): Promise<Gasto[]> {
  exigir(actor, "finanzas:leer");
  return filas({
    desde: dia(f.desde, "desde"),
    hasta: dia(f.hasta, "hasta"),
    empresaId: f.empresaId,
    tipo: f.tipo == null || f.tipo === "" ? null : tipoGasto(f.tipo),
    categoria: typeof f.categoria === "string" && f.categoria.trim() ? f.categoria.trim() : null,
  });
}

/* ---------- Validación compartida con recurrentes e ingresos ---------- */

export const txt = (v: unknown, campo: string, max = 200): string => {
  const t = typeof v === "string" ? v.trim() : "";
  if (!t) throw new ErrorCrm(400, "campo_requerido", `Falta ${campo}.`, campo);
  return t.slice(0, max);
};

export const txtOpcional = (v: unknown, campo: string, max = 1000): string | null => {
  if (v == null || v === "") return null;
  if (typeof v !== "string") throw new ErrorCrm(400, "campo_invalido", `${campo}: texto.`, campo);
  return v.trim().slice(0, max) || null;
};

export function tipoGasto(v: unknown): TipoGasto {
  if (!(TIPOS_GASTO as readonly unknown[]).includes(v)) throw new ErrorCrm(400, "campo_invalido", "tipo: fijo o variable.", "tipo");
  return v as TipoGasto;
}

export function metodoPago(v: unknown): MetodoPago | null {
  if (v == null || v === "") return null;
  if (!(METODOS_PAGO as readonly unknown[]).includes(v)) throw new ErrorCrm(400, "campo_invalido", `metodo: ${METODOS_PAGO.join(", ")}.`, "metodo");
  return v as MetodoPago;
}

export async function empresaOpcional(v: unknown): Promise<number | null> {
  if (v == null || v === "") return null;
  const id = Number(v);
  if (!Number.isInteger(id) || id <= 0 || !(await sql`SELECT 1 FROM crm_empresas WHERE id = ${id}`).rows[0]) throw new ErrorCrm(404, "no_existe", `No hay empresa ${String(v)}.`, "empresa_id");
  return id;
}

/** El día de un gasto o ingreso: vacío = hoy; nunca futuro (lo que se repite lo apunta el sistema el día que toca). */
export function fechaPasada(v: unknown, ahora: Date, que: string): string {
  const hoy = diaColombia(null, ahora).dia;
  const fecha = dia(v, "fecha") ?? hoy;
  if (fecha > hoy) throw new ErrorCrm(400, "campo_invalido", `fecha: ${que} no puede ser futuro.`, "fecha");
  return fecha;
}

/* ---------- Escritura ---------- */

export async function crearGasto(actor: Actor, d: Record<string, unknown>, ahora = new Date()): Promise<Gasto> {
  exigir(actor, "finanzas:escribir");
  const fecha = fechaPasada(d.fecha, ahora, "un gasto");
  const proveedor = txt(d.proveedor, "proveedor");
  const concepto = txt(d.concepto, "concepto", 300);
  const valor = monto(d.valor, "valor", { requerido: true, positivo: true })!;
  const m = moneda(d.moneda ?? "COP");
  const empresaId = await empresaOpcional(d.empresa_id);
  if ("recurrente" in d && typeof d.recurrente !== "boolean") throw new ErrorCrm(400, "campo_invalido", "recurrente: true o false.", "recurrente");
  // Quien llama sin tipo (CLI y agentes de antes): «recurrente» era la forma de decir fijo.
  const tipo = d.tipo == null || d.tipo === "" ? (d.recurrente === true ? "fijo" : "variable") : tipoGasto(d.tipo);
  const categoria = txtOpcional(d.categoria, "categoria", 80) ?? "Otros";
  const t = await tasasDelDia(fecha, { eur: monto(d.tasa_eur, "tasa_eur", { positivo: true }), usd: monto(d.tasa_usd, "tasa_usd", { positivo: true }) }, ahora);
  const r = await sql<{ id: number }>`
    INSERT INTO crm_gastos (fecha, proveedor, concepto, valor, moneda, tasa_eur, tasa_cop, empresa_id, recurrente, tipo, categoria, metodo, notas, creado_por)
    VALUES (${fecha}, ${proveedor}, ${concepto}, ${valor}, ${m}, ${t.eur}, ${copPor(m, t)}, ${empresaId}, ${tipo === "fijo"}, ${tipo},
      ${categoria}, ${metodoPago(d.metodo)}, ${txtOpcional(d.notas, "notas")}, ${actor.usuario.id})
    RETURNING id`;
  const g = (await gastoPorId(r.rows[0].id))!;
  await auditar(actor, "crear", "gasto", g.id, null, { ...g, fuente_tasa: t.fuente });
  return g;
}

/**
 * Corrige un gasto: lo apuntado de una suscripción suele cobrar otro valor
 * (uso por API, otra tasa del banco). Cambiar fecha, valor o moneda vuelve a
 * tomar la tasa de la fecha. `estado: "apuntado"` devuelve un mes omitido.
 */
export async function editarGasto(actor: Actor, id: number, d: Record<string, unknown>, ahora = new Date()): Promise<Gasto> {
  exigir(actor, "finanzas:escribir");
  const g = await gastoPorId(id);
  if (!g) throw new ErrorCrm(404, "no_existe", `No hay gasto ${id}.`);
  const n = {
    fecha: "fecha" in d ? fechaPasada(d.fecha, ahora, "un gasto") : g.fecha,
    proveedor: "proveedor" in d ? txt(d.proveedor, "proveedor") : g.proveedor,
    concepto: "concepto" in d ? txt(d.concepto, "concepto", 300) : g.concepto,
    valor: "valor" in d ? monto(d.valor, "valor", { requerido: true, positivo: true })! : Number(g.valor),
    moneda: "moneda" in d ? moneda(d.moneda) : g.moneda,
    tipo: "tipo" in d ? tipoGasto(d.tipo) : g.tipo,
    categoria: "categoria" in d ? txtOpcional(d.categoria, "categoria", 80) ?? "Otros" : g.categoria,
    metodo: "metodo" in d ? metodoPago(d.metodo) : g.metodo,
    notas: "notas" in d ? txtOpcional(d.notas, "notas") : g.notas,
    empresa_id: "empresa_id" in d ? await empresaOpcional(d.empresa_id) : g.empresa_id,
    estado: g.estado,
  };
  if ("estado" in d) {
    if (d.estado !== "apuntado" && d.estado !== "saltado") throw new ErrorCrm(400, "campo_invalido", "estado: apuntado o saltado.", "estado");
    if (d.estado === "saltado" && g.recurrente_id === null) throw new ErrorCrm(400, "campo_invalido", "Solo se omite el mes de un fijo o una suscripción; un gasto suelto se borra.", "estado");
    n.estado = d.estado;
  }
  let tasas = { eur: g.tasa_eur, cop: g.tasa_cop };
  if (n.fecha !== g.fecha || n.moneda !== g.moneda || "tasa_eur" in d || "tasa_usd" in d) {
    const t = await tasasDelDia(n.fecha, { eur: monto(d.tasa_eur, "tasa_eur", { positivo: true }), usd: monto(d.tasa_usd, "tasa_usd", { positivo: true }) }, ahora);
    tasas = { eur: String(t.eur), cop: String(copPor(n.moneda, t)) };
  }
  await sql`
    UPDATE crm_gastos SET fecha = ${n.fecha}, proveedor = ${n.proveedor}, concepto = ${n.concepto}, valor = ${n.valor}, moneda = ${n.moneda},
      tasa_eur = ${tasas.eur}, tasa_cop = ${tasas.cop}, tipo = ${n.tipo}, recurrente = ${n.tipo === "fijo"}, categoria = ${n.categoria},
      metodo = ${n.metodo}, notas = ${n.notas}, empresa_id = ${n.empresa_id}, estado = ${n.estado}, updated_at = NOW()
    WHERE id = ${id}`;
  const despues = (await gastoPorId(id))!;
  await auditar(actor, "editar", "gasto", id, g, despues);
  return despues;
}

/** Borra un gasto suelto; uno que vino de un fijo o una suscripción queda omitido ese mes. */
export async function borrarGasto(actor: Actor, id: number): Promise<"borrado" | "omitido"> {
  exigir(actor, "finanzas:escribir");
  const g = await gastoPorId(id);
  if (!g) throw new ErrorCrm(404, "no_existe", `No hay gasto ${id}.`);
  if (g.recurrente_id !== null) {
    await sql`UPDATE crm_gastos SET estado = 'saltado', updated_at = NOW() WHERE id = ${id}`;
    await auditar(actor, "omitir", "gasto", id, g, { ...g, estado: "saltado" });
    return "omitido";
  }
  await sql`DELETE FROM crm_gastos WHERE id = ${id}`;
  await auditar(actor, "borrar", "gasto", id, g, null);
  return "borrado";
}
