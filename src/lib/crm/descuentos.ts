import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { type Aprobacion, registrarEjecutor, solicitar } from "./aprobaciones";
import { auditar } from "./auditoria";
import { precioVigente, productoPorNombre } from "./catalogo";
import { plata } from "./formato";
import { conDescuento, DESCUENTO_TOPE, MOTIVOS_DESCUENTO, type MotivoDescuento } from "./descuento-limites";
import { exigir, puede } from "./guardia";
import { type Oportunidad, oportunidadPorId } from "./oportunidades";

/**
 * Descuento del vendedor (docs/crm/spec-vendedor.md §2.1, decisión de Victor
 * del 7-dic-2026): se cotiza con el precio de LISTA del arranque y un
 * descuento que el vendedor activa caso por caso, con motivo.
 *
 * - Recomendado 10–15 %; tope 20 % sobre la lista, promo incluida (el % es el
 *   total que se rebaja, no se suma a una promo). No toca la mensualidad.
 * - Hasta el tope se aplica directo. Por encima, quien no puede fijar precios
 *   (`precio:fijar`) lo deja en Aprobaciones como `aplicar_descuento`.
 * - Solo en oportunidades abiertas: ganada, la comisión ya se pactó con ese precio.
 */
export { DESCUENTO_RECOMENDADO, DESCUENTO_TOPE, MOTIVOS_DESCUENTO, type MotivoDescuento } from "./descuento-limites";

type Pedido = { pct: number; motivo: MotivoDescuento | null; detalle: string | null };

export type ResultadoDescuento =
  | { estado: "aplicado"; oportunidad: Oportunidad }
  | { estado: "pendiente"; aprobacion: Aprobacion };

function validar(d: { pct?: unknown; motivo?: unknown; detalle?: unknown }): Pedido {
  const pct = typeof d.pct === "number" ? d.pct : Number(String(d.pct ?? "").replace(",", "."));
  if (d.pct === undefined || d.pct === null || d.pct === "" || !Number.isFinite(pct) || pct < 0 || pct > 100) {
    throw new ErrorCrm(400, "campo_invalido", "pct: el descuento en %, de 0 a 100 (p. ej. 12,5).", "pct");
  }
  const redondo = Math.round(pct * 100) / 100;
  const detalle = typeof d.detalle === "string" && d.detalle.trim() ? d.detalle.trim().slice(0, 300) : null;
  if (redondo === 0) return { pct: 0, motivo: null, detalle: null }; // precio de lista: no hay nada que justificar
  const motivo = typeof d.motivo === "string" ? d.motivo.trim() : "";
  if (!motivo) throw new ErrorCrm(400, "campo_requerido", `Di por qué el descuento: ${Object.keys(MOTIVOS_DESCUENTO).join(", ")}.`, "motivo");
  if (!(motivo in MOTIVOS_DESCUENTO)) throw new ErrorCrm(400, "campo_invalido", `motivo: ${Object.keys(MOTIVOS_DESCUENTO).join(", ")}.`, "motivo");
  if (motivo === "otro" && !detalle) throw new ErrorCrm(400, "campo_requerido", "Con motivo «otro», escribe cuál en detalle.", "detalle");
  return { pct: redondo, motivo: motivo as MotivoDescuento, detalle };
}

const textoMotivo = (p: Pedido) => (p.motivo ? `${MOTIVOS_DESCUENTO[p.motivo]}${p.detalle ? `: ${p.detalle}` : ""}` : null);

/** Lista del arranque y de la mensualidad del producto de la oportunidad (ServiNomic si no tiene). La página de la oportunidad la usa para el formulario. */
export async function listaDe(o: Pick<Oportunidad, "producto_id">) {
  const productoId = o.producto_id ?? (await productoPorNombre("ServiNomic"))?.id ?? null;
  if (!productoId) throw new ErrorCrm(400, "sin_producto", "La oportunidad no tiene producto y no hay ServiNomic en el catálogo.", "producto_id");
  const arranque = await precioVigente(productoId, "arranque");
  if (!arranque) throw new ErrorCrm(400, "sin_precio", "El producto no tiene precio de arranque publicado: ponlo en Productos.", "producto_id");
  const mensual = await precioVigente(productoId, "mensualidad");
  return { productoId, lista: Number(arranque.valor), moneda: arranque.moneda, mensual: mensual && mensual.moneda === arranque.moneda ? Number(mensual.valor) : null };
}

async function abierta(id: number): Promise<Oportunidad> {
  const o = await oportunidadPorId(id);
  if (!o) throw new ErrorCrm(404, "no_existe", `No hay oportunidad ${id}.`);
  if (o.etapa === "ganado" || o.etapa === "perdido") throw new ErrorCrm(409, "oportunidad_cerrada", `La oportunidad está ${o.etapa}: el precio ya no se cambia aquí.`);
  return o;
}

/** Escribe el precio con el descuento. Exige que siga abierta en la misma sentencia. */
async function aplicar(actor: Actor, o: Oportunidad, p: Pedido): Promise<Oportunidad> {
  const l = await listaDe(o);
  const valor = conDescuento(l.lista, p.pct);
  const r = await sql`
    UPDATE crm_oportunidades SET producto_id = ${l.productoId}, precio_lista_arranque = ${l.lista}, descuento_pct = ${p.pct},
      descuento_motivo = ${textoMotivo(p)}, valor_arranque = ${valor}, valor_mensual = COALESCE(${l.mensual}::numeric, valor_mensual),
      moneda = ${l.moneda}, updated_at = NOW()
    WHERE id = ${o.id} AND etapa NOT IN ('ganado', 'perdido') RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(409, "oportunidad_cerrada", "La oportunidad se cerró mientras tanto. Recarga.");
  const despues = (await oportunidadPorId(o.id))!;
  await auditar(actor, "descuento", "oportunidad", o.id,
    { valor_arranque: o.valor_arranque, descuento_pct: o.descuento_pct, moneda: o.moneda },
    { valor_arranque: despues.valor_arranque, descuento_pct: despues.descuento_pct, lista: l.lista, moneda: l.moneda, motivo: despues.descuento_motivo });
  return despues;
}

export async function aplicarDescuento(actor: Actor, oportunidadId: number, d: { pct?: unknown; motivo?: unknown; detalle?: unknown }): Promise<ResultadoDescuento> {
  exigir(actor, "descuento:aplicar");
  const p = validar(d);
  const o = await abierta(oportunidadId);
  if (p.pct <= DESCUENTO_TOPE || puede(actor, "precio:fijar")) return { estado: "aplicado", oportunidad: await aplicar(actor, o, p) };

  const ya = await sql<{ id: number }>`
    SELECT id FROM crm_aprobaciones WHERE tipo = 'aplicar_descuento' AND entidad = 'oportunidad' AND entidad_id = ${String(o.id)} AND estado = 'pendiente' LIMIT 1`;
  if (ya.rows[0]) throw new ErrorCrm(409, "ya_pendiente", `Ya hay un descuento de esta oportunidad esperando aprobación (N.º ${ya.rows[0].id}).`);
  const l = await listaDe(o);
  const valor = conDescuento(l.lista, p.pct);
  const aprobacion = await solicitar(actor, {
    tipo: "aplicar_descuento",
    payload: { oportunidad_id: o.id, pct: p.pct, motivo: p.motivo, detalle: p.detalle },
    vistaPrevia: [
      `Descuento de ${p.pct} % sobre el arranque (tope del vendedor: ${DESCUENTO_TOPE} %).`,
      `Oportunidad: ${o.titulo}${o.empresa ? ` · ${o.empresa}` : ""}`,
      `Lista ${plata(l.lista, l.moneda)} → ${plata(valor, l.moneda)}`,
      `Motivo: ${textoMotivo(p)}`,
    ].join("\n"),
    entidad: "oportunidad",
    entidadId: o.id,
  });
  return { estado: "pendiente", aprobacion };
}

// Al aprobar: quien aprueba puede fijar precios; se recalcula con la lista de ese momento.
registrarEjecutor("aplicar_descuento", async (payload, aprobador) => {
  exigir(aprobador, "precio:fijar");
  const id = Number(payload.oportunidad_id);
  if (!Number.isInteger(id)) throw new ErrorCrm(400, "campo_invalido", "oportunidad_id inválido.", "oportunidad_id");
  const o = await aplicar(aprobador, await abierta(id), validar(payload));
  return { oportunidad_id: o.id, valor_arranque: o.valor_arranque, descuento_pct: o.descuento_pct };
});
