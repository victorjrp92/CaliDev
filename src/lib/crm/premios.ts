import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { auditar } from "./auditoria";
import { METODOS_PAGO } from "./categorias-finanzas";
import { pctDeVenta, reglaVigente, siguienteVenta } from "./comisiones";
import { dia } from "./dinero";
import { exigir, puede } from "./guardia";
import { tasasDelDia } from "./tasas";

/**
 * Premio de las mensualidades (docs/crm/spec-ventas-agentico.md §1.5, decisión
 * de Victor del 28-dic-2026): cuando los clientes de un vendedor han pagado la
 * meta de su regla, desde ese momento gana un % de cada mensualidad que paguen.
 *
 * - Qué pago es de qué vendedor lo dice la vista `crm_cobros_vendedor`.
 * - La meta se alcanza una vez y queda congelada (monto y %): ni una regla
 *   nueva ni una venta anulada la quitan. El pago que la cruza no da premio.
 * - Un premio por pago (`cobro_id` único): correrlo dos veces no duplica.
 * - Si el vendedor ya no está activo cuando entra el pago, queda `no_aplica`.
 */
export type Premio = {
  id: number;
  vendedor_id: number;
  vendedor: string;
  cobro_id: number;
  empresa_id: number | null;
  empresa: string | null;
  base_cop: string;
  pct: string;
  valor_cop: string;
  estado: "por_pagar" | "pagada" | "no_aplica";
  gasto_id: number | null;
  pagado_at: string;
  pagada_at: string | null;
};

export type Avance = {
  ventas: number;
  /** % del arranque de la próxima venta. */
  pct: number;
  siguiente: number;
  pagado_cop: number;
  meta_cop: number | null;
  falta_cop: number | null;
  alcanzada_at: string | null;
  pct_premio: number | null;
};

/** Marca las metas recién alcanzadas y crea los premios que falten. Devuelve cuántos premios nacieron. */
export async function premiosAlDia(ahora = new Date()): Promise<number> {
  const hoy = diaColombia(null, ahora).dia;
  const metas = await sql<{ vendedor_id: number; meta_cop: string; pct: string }>`
    INSERT INTO crm_comision_metas (vendedor_id, meta_cop, pct, cobro_id, alcanzada_at)
    SELECT DISTINCT ON (a.vendedor_id) a.vendedor_id, g.meta_cop, g.pct_premio, a.cobro_id,
      GREATEST(a.pagado_at, g.vigente_desde::timestamp AT TIME ZONE 'America/Bogota')
    FROM (
      SELECT vendedor_id, cobro_id, pagado_at, SUM(cop) OVER (PARTITION BY vendedor_id ORDER BY pagado_at, cobro_id) AS acumulado
      FROM crm_cobros_vendedor
    ) a
    JOIN LATERAL (
      SELECT r.meta_cop, r.pct_premio, r.vigente_desde FROM crm_comision_reglas r
      WHERE (r.vendedor_id = a.vendedor_id OR r.vendedor_id IS NULL) AND r.vigente_desde <= ${hoy}::date
      ORDER BY (r.vendedor_id IS NULL), r.vigente_desde DESC, r.id DESC LIMIT 1
    ) g ON g.meta_cop IS NOT NULL
    WHERE a.acumulado >= g.meta_cop
    ORDER BY a.vendedor_id, a.pagado_at, a.cobro_id
    ON CONFLICT (vendedor_id) DO NOTHING
    RETURNING vendedor_id, meta_cop, pct`;
  for (const m of metas.rows) await auditar(null, "alcanzar_meta", "comision_meta", m.vendedor_id, null, m);
  const r = await sql`
    INSERT INTO crm_comision_premios (vendedor_id, cobro_id, empresa_id, base_cop, pct, valor_cop, estado)
    SELECT v.vendedor_id, v.cobro_id, v.empresa_id, ROUND(v.cop, 2), m.pct, ROUND(v.cop * m.pct / 100, 2),
      CASE WHEN u.activo THEN 'por_pagar' ELSE 'no_aplica' END
    FROM crm_cobros_vendedor v
    JOIN crm_comision_metas m ON m.vendedor_id = v.vendedor_id
    JOIN crm_usuarios u ON u.id = v.vendedor_id
    WHERE v.concepto = 'mensualidad' AND (v.pagado_at, v.cobro_id) > (m.alcanzada_at, m.cobro_id)
    ON CONFLICT (cobro_id) DO NOTHING`;
  return r.rowCount ?? 0;
}

function soloSuyo(actor: Actor): number | null {
  if (puede(actor, "finanzas:leer")) return null;
  exigir(actor, "finanzas:propias");
  return actor.usuario.id;
}

/** Los premios que valen dinero (los `no_aplica` no se muestran). */
export async function listarPremios(actor: Actor): Promise<Premio[]> {
  const propio = soloSuyo(actor);
  const r = await sql<Premio>`
    SELECT p.id, p.vendedor_id, u.nombre AS vendedor, p.cobro_id, p.empresa_id, e.nombre AS empresa, p.base_cop, p.pct, p.valor_cop,
      p.estado, p.gasto_id, c.pagado_at, p.pagada_at
    FROM crm_comision_premios p JOIN crm_usuarios u ON u.id = p.vendedor_id JOIN crm_cobros c ON c.id = p.cobro_id
    LEFT JOIN crm_empresas e ON e.id = p.empresa_id
    WHERE p.estado <> 'no_aplica' AND (${propio}::int IS NULL OR p.vendedor_id = ${propio})
    ORDER BY c.pagado_at DESC, p.id DESC LIMIT 1000`;
  return r.rows;
}

/** En qué venta va, con qué % y cuánto le falta para el premio. */
export async function avanceDe(actor: Actor, vendedorId: number, ahora = new Date()): Promise<Avance> {
  const propio = soloSuyo(actor);
  if (propio !== null && propio !== vendedorId) throw new ErrorCrm(404, "no_existe", "No hay ese vendedor.");
  const [regla, siguiente, d] = await Promise.all([
    reglaVigente(vendedorId, diaColombia(null, ahora).dia),
    siguienteVenta(vendedorId),
    sql<{ ventas: number; pagado: string; meta_cop: string | null; pct: string | null; alcanzada_at: string | null }>`
      SELECT (SELECT count(*)::int FROM crm_comisiones WHERE vendedor_id = ${vendedorId} AND estado <> 'anulada') AS ventas,
        (SELECT COALESCE(ROUND(SUM(cop), 2), 0) FROM crm_cobros_vendedor WHERE vendedor_id = ${vendedorId}) AS pagado,
        m.meta_cop, m.pct, m.alcanzada_at
      FROM (SELECT 1) x LEFT JOIN crm_comision_metas m ON m.vendedor_id = ${vendedorId}`,
  ]);
  const { ventas, pagado, ...m } = d.rows[0];
  const meta = m.meta_cop ?? regla?.meta_cop ?? null;
  const premio = m.pct ?? regla?.pct_premio ?? null;
  const pagadoCop = Number(pagado);
  return {
    ventas,
    pct: pctDeVenta(regla, siguiente),
    siguiente,
    pagado_cop: pagadoCop,
    meta_cop: meta === null ? null : Number(meta),
    falta_cop: meta === null ? null : m.alcanzada_at ? 0 : Math.max(0, Number(meta) - pagadoCop),
    alcanzada_at: m.alcanzada_at,
    pct_premio: premio === null ? null : Number(premio),
  };
}

/**
 * El dueño paga todos los premios pendientes de un vendedor: en UNA sentencia
 * quedan pagados y nace un solo gasto «Comisiones de venta» por la suma.
 */
export async function pagarPremios(actor: Actor, vendedorId: number, d: { fecha?: unknown; metodo?: unknown } = {}, ahora = new Date()): Promise<{ gasto_id: number; premios: number; valor_cop: number }> {
  exigir(actor, "comisiones:configurar");
  exigir(actor, "finanzas:escribir");
  const hoy = diaColombia(null, ahora).dia;
  const fecha = dia(d.fecha, "fecha") ?? hoy;
  if (fecha > hoy) throw new ErrorCrm(400, "campo_invalido", "fecha no puede ser futura.", "fecha");
  const metodo = d.metodo == null || d.metodo === "" ? "transferencia" : String(d.metodo);
  if (!(METODOS_PAGO as readonly string[]).includes(metodo)) throw new ErrorCrm(400, "campo_invalido", `metodo: ${METODOS_PAGO.join(", ")}.`, "metodo");
  const t = await tasasDelDia(fecha, {}, ahora);
  const r = await sql<{ gasto_id: number; premios: number; valor_cop: string }>`
    WITH nuevo AS MATERIALIZED (SELECT nextval(pg_get_serial_sequence('crm_gastos', 'id'))::int AS id),
    p AS (
      UPDATE crm_comision_premios SET estado = 'pagada', gasto_id = (SELECT id FROM nuevo),
        pagada_at = ${fecha === hoy ? ahora.toISOString() : `${fecha}T17:00:00.000Z`}
      WHERE vendedor_id = ${vendedorId} AND estado = 'por_pagar' RETURNING valor_cop
    ),
    g AS (
      INSERT INTO crm_gastos (id, fecha, proveedor, concepto, valor, moneda, tasa_eur, tasa_cop, recurrente, tipo, categoria, metodo, notas, creado_por)
      SELECT (SELECT id FROM nuevo), ${fecha}, u.nombre, 'Premio por mensualidades', x.valor, 'COP', ${t.eur}, 1, FALSE, 'variable',
        'Comisiones de venta', ${metodo}, x.n || ' mensualidades', ${actor.usuario.id}
      FROM (SELECT SUM(valor_cop) AS valor, count(*) AS n FROM p) x JOIN crm_usuarios u ON u.id = ${vendedorId}
      WHERE x.n > 0 RETURNING id, valor
    )
    SELECT g.id AS gasto_id, (SELECT count(*)::int FROM p) AS premios, g.valor AS valor_cop FROM g`;
  if (!r.rows[0]) throw new ErrorCrm(409, "no_por_pagar", "No hay premios por pagar de ese vendedor.");
  const pago = { ...r.rows[0], valor_cop: Number(r.rows[0].valor_cop) };
  await auditar(actor, "pagar", "comision_premios", vendedorId, null, { ...pago, fecha, metodo });
  return pago;
}
