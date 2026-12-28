import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { diasDesde } from "./etapas-guia";
import { mesActual, type MetaConAvance, metasDelMes, visible } from "./metas";
import { cantidad, medidaDe, MES_OK, mesMas, NOMBRE_ESTADO, nombreDelMes, PROCESOS_META } from "./metas-reglas";
import { DIAS_QUIETA, etapaInicial, procesoDe } from "./procesos";

/**
 * Reporte de cumplimiento (28-dic-2026): mes a mes, qué se planeó, qué se
 * logró y qué faltó, con las tareas que quedaron abiertas. Lee la base cada
 * vez: un pago que se registra tarde corrige el mes al que pertenece.
 */
export type PendienteReporte = { id: number; titulo: string; area: string; etapa: string | null; asignada: string | null; vence_at: string | null; dias_quieta: number | null };
export type MetaReporte = Pick<MetaConAvance, "id" | "nombre" | "proceso" | "medida" | "unidad" | "objetivo" | "planeado" | "actual" | "estado" | "responsable"> & {
  /** Porcentaje del objetivo; null si la meta es «no pasar de» o no hay dato. */
  cumplimiento: number | null;
  /** Qué faltó para cumplirla, en palabras; null si no falta nada. */
  falta: string | null;
  tareas_hechas: number;
  tareas_total: number;
  pendientes: PendienteReporte[];
  /** Tareas que se pasaron a un mes posterior: aquí tampoco se hicieron. */
  pasadas: string[];
};
export type MesReporte = { mes: string; cerrado: boolean; metas: MetaReporte[]; cumplidas: number; no_cumplidas: number; quitadas: string[] };
export type Reporte = {
  desde: string;
  hasta: string;
  meses: MesReporte[];
  /** Solo de meses cerrados: los demás todavía se pueden cumplir. */
  total: { cerradas: number; cumplidas: number; porcentaje: number | null };
  procesos: { clave: string; nombre: string; cerradas: number; cumplidas: number }[];
};

export const MESES_MAX = 12;

export async function reporteMetas(actor: Actor, desde: string, hasta: string, ahora = new Date()): Promise<Reporte> {
  if (!MES_OK.test(desde)) throw new ErrorCrm(400, "campo_invalido", "desde: AAAA-MM.", "desde");
  if (!MES_OK.test(hasta) || hasta < desde) throw new ErrorCrm(400, "campo_invalido", "hasta: AAAA-MM, igual o posterior a desde.", "hasta");
  if (mesMas(desde, MESES_MAX - 1) < hasta) throw new ErrorCrm(400, "campo_invalido", `El reporte cubre hasta ${MESES_MAX} meses.`, "hasta");
  const actual = mesActual(ahora);
  const meses: MesReporte[] = [];
  for (let mes = desde; mes <= hasta; mes = mesMas(mes, 1)) {
    const metas = await metasDelMes(actor, mes, ahora);
    const pasadas = await sql<{ meta_id: string; titulo: string }>`
      SELECT a.entidad_id AS meta_id, t.titulo FROM crm_auditoria a
      CROSS JOIN LATERAL jsonb_array_elements_text(a.despues->'tareas') x(id) JOIN crm_tareas t ON t.id = x.id::int
      WHERE a.entidad = 'meta' AND a.accion = 'pasar_pendientes' AND a.entidad_id = ANY(${metas.map((m) => String(m.id))}::text[]) ORDER BY t.id`;
    // Quitar una meta con el mes ya en marcha no la borra del reporte: se nombra.
    const quitadas = await sql<{ nombre: string; medida: string }>`
      SELECT nombre, medida FROM crm_metas WHERE mes = ${mes} AND archivada_at >= ${`${mes}-01T05:00:00Z`}::timestamptz ORDER BY id`;
    const cerrado = mes < actual;
    const filas = metas.map((m): MetaReporte => {
      const maximo = medidaDe(m.medida)?.sentido === "maximo";
      const suyas = pasadas.rows.filter((p) => p.meta_id === String(m.id)).map((p) => p.titulo);
      return {
        id: m.id, nombre: m.nombre, proceso: m.proceso, medida: m.medida, unidad: m.unidad, objetivo: m.objetivo, planeado: m.planeado, actual: m.actual,
        estado: m.estado, responsable: m.responsable,
        cumplimiento: maximo || m.actual === null ? null : Math.round((m.actual / m.objetivo) * 100),
        falta: m.actual === null ? "No quedó registrado" : m.faltan === 0 ? null : maximo ? `${cantidad(m, m.faltan)} de más` : cantidad(m, m.faltan),
        tareas_hechas: m.tareas.filter((t) => t.estado === "hecha").length,
        tareas_total: m.tareas.length + suyas.length,
        pendientes: m.tareas.filter((t) => t.estado === "abierta").map((t) => {
          const p = procesoDe(t.area);
          const dias = diasDesde(t.etapa_at ?? t.created_at, ahora);
          return {
            id: t.id, titulo: t.titulo, area: t.area, asignada: t.asignada, vence_at: t.vence_at,
            etapa: p?.etapas.find((e) => e.clave === (t.etapa ?? etapaInicial(p)))?.nombre ?? null,
            dias_quieta: p && dias >= DIAS_QUIETA ? dias : null,
          };
        }),
        pasadas: suyas,
      };
    });
    const cumplidas = filas.filter((f) => f.estado === "cumplida").length;
    meses.push({
      mes, cerrado, metas: filas, cumplidas, no_cumplidas: filas.filter((f) => f.estado === "no_cumplida").length,
      quitadas: quitadas.rows.filter((q) => visible(actor, medidaDe(q.medida))).map((q) => q.nombre),
    });
  }
  const cerradas = meses.filter((m) => m.cerrado).flatMap((m) => m.metas);
  const si = (x: MetaReporte[]) => x.filter((m) => m.estado === "cumplida").length;
  return {
    desde, hasta, meses,
    total: { cerradas: cerradas.length, cumplidas: si(cerradas), porcentaje: cerradas.length ? Math.round((si(cerradas) / cerradas.length) * 100) : null },
    procesos: PROCESOS_META.map((p) => {
      const suyas = cerradas.filter((m) => m.proceso === p.clave);
      return { clave: p.clave, nombre: p.nombre, cerradas: suyas.length, cumplidas: si(suyas) };
    }).filter((p) => p.cerradas > 0),
  };
}

/** Un texto que empieza como fórmula se escribe con apóstrofo: Excel no lo ejecuta. */
const celda = (v: string | number | null) => {
  if (typeof v === "number") return String(v).replace(".", ",");
  const t = (v ?? "").replace(/^([=+\-@\t\r])/, "'$1");
  return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** Una fila por meta, para Excel en español: `;`, coma decimal, UTF-8 con BOM. */
export function reporteCsv(r: Reporte): { nombre: string; csv: string } {
  const lineas = [["mes", "proceso", "meta", "responsable", "planeado", "objetivo", "logrado", "cumplimiento_pct", "estado", "que_falta", "tareas_hechas", "tareas_total", "tareas_pendientes", "tareas_pasadas"].join(";")];
  for (const m of r.meses) {
    for (const x of m.metas) {
      lineas.push([
        m.mes, PROCESOS_META.find((p) => p.clave === x.proceso)?.nombre ?? x.proceso, x.nombre, x.responsable, x.planeado, x.objetivo, x.actual, x.cumplimiento,
        NOMBRE_ESTADO[x.estado].texto, x.falta, x.tareas_hechas, x.tareas_total, x.pendientes.map((t) => t.titulo).join(" | "), x.pasadas.join(" | "),
      ].map(celda).join(";"));
    }
  }
  return { nombre: `calidev-metas-${r.desde}-a-${r.hasta}.csv`, csv: `\uFEFF${lineas.join("\r\n")}\r\n` };
}

/** Los primeros días de cada mes, cómo cerró el anterior; null después o si no tenía metas. */
export type CierreMetas = { mes: string; nombre: string; metas: number; cumplidas: number; pendientes: number };
export async function cierreReciente(actor: Actor, ahora = new Date()): Promise<CierreMetas | null> {
  const { dia } = diaColombia(null, ahora);
  if (Number(dia.slice(8)) > 7) return null;
  const mes = mesMas(dia.slice(0, 7), -1);
  const metas = await metasDelMes(actor, mes, ahora);
  if (!metas.length) return null;
  return {
    mes, nombre: nombreDelMes(mes), metas: metas.length, cumplidas: metas.filter((m) => m.estado === "cumplida").length,
    pendientes: metas.reduce((n, m) => n + m.tareas.filter((t) => t.estado === "abierta").length, 0),
  };
}
