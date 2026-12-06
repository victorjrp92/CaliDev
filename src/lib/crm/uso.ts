import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { diaColombia } from "./agenda";
import { exigir } from "./guardia";

/**
 * Uso diario de la app de cada cliente (6-dic-2026). La instalación del
 * cliente lo reporta una vez al día con una clave que solo tiene
 * `uso:reportar`; repetir un día lo reemplaza. Con esto el tablero de Clientes
 * distingue «entregado sin uso», «activo» y «en riesgo».
 */
export type UsoReportado = { dia: string; sesiones: number; usuarios?: number | null; registros?: number | null };

const conteo = (v: unknown, campo: string, requerido: boolean): number | null => {
  if (v === undefined || v === null) {
    if (requerido) throw new ErrorCrm(400, "campo_requerido", `Falta ${campo}.`, campo);
    return null;
  }
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) throw new ErrorCrm(400, "campo_invalido", `${campo} debe ser un entero de 0 en adelante.`, campo);
  return v;
};

export async function reportarUso(actor: Actor, proyectoId: number, d: Record<string, unknown>) {
  exigir(actor, "uso:reportar");
  const dia = typeof d.dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.dia) ? d.dia : null;
  if (!dia || Number.isNaN(Date.parse(`${dia}T12:00:00Z`))) throw new ErrorCrm(400, "campo_invalido", "dia debe ser AAAA-MM-DD.", "dia");
  if (dia > diaColombia(null).dia) throw new ErrorCrm(400, "campo_invalido", "dia no puede ser futuro (hora de Colombia).", "dia");
  const sesiones = conteo(d.sesiones, "sesiones", true)!;
  const usuarios = conteo(d.usuarios, "usuarios", false);
  const registros = conteo(d.registros, "registros", false);
  const p = await sql<{ id: number }>`SELECT id FROM crm_proyectos WHERE id = ${proyectoId}`;
  if (!p.rows[0]) throw new ErrorCrm(404, "no_existe", `No hay proyecto ${proyectoId}.`);
  await sql`
    INSERT INTO crm_uso_diario (proyecto_id, dia, sesiones, usuarios, registros)
    VALUES (${proyectoId}, ${dia}, ${sesiones}, ${usuarios}, ${registros})
    ON CONFLICT (proyecto_id, dia) DO UPDATE SET sesiones = EXCLUDED.sesiones, usuarios = EXCLUDED.usuarios,
      registros = EXCLUDED.registros, reportado_at = NOW()`;
  return { proyecto_id: proyectoId, dia, sesiones, usuarios, registros };
}

export type ResumenUso = {
  /** Sesiones de los últimos 7 días (hoy al final); un día sin reporte cuenta 0. null si nunca reportó. */
  uso7: number[] | null;
  total: number;
  ultimo_dia_con_uso: string | null;
};

const SIN_REPORTES: ResumenUso = { uso7: null, total: 0, ultimo_dia_con_uso: null };

/** El uso de varios proyectos de una vez, para el tablero. */
export async function usoDe(ids: number[], ahora = new Date()): Promise<Map<number, ResumenUso>> {
  const m = new Map<number, ResumenUso>();
  if (!ids.length) return m;
  const hoy = diaColombia(null, ahora).dia;
  const dias = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${hoy}T12:00:00Z`) - (6 - i) * 864e5).toISOString().slice(0, 10));
  const [tot, sem] = await Promise.all([
    sql<{ proyecto_id: number; total: number; ultimo: string | null }>`
      SELECT proyecto_id, sum(sesiones)::int AS total, to_char(max(dia) FILTER (WHERE sesiones > 0), 'YYYY-MM-DD') AS ultimo
      FROM crm_uso_diario WHERE proyecto_id = ANY(${ids}::int[]) GROUP BY proyecto_id`,
    sql<{ proyecto_id: number; dia: string; sesiones: number }>`
      SELECT proyecto_id, to_char(dia, 'YYYY-MM-DD') AS dia, sesiones FROM crm_uso_diario
      WHERE proyecto_id = ANY(${ids}::int[]) AND dia >= ${dias[0]}::date`,
  ]);
  for (const t of tot.rows) {
    const uso7 = dias.map((d) => sem.rows.find((s) => s.proyecto_id === t.proyecto_id && s.dia === d)?.sesiones ?? 0);
    m.set(t.proyecto_id, { uso7, total: Number(t.total), ultimo_dia_con_uso: t.ultimo });
  }
  for (const id of ids) if (!m.has(id)) m.set(id, SIN_REPORTES);
  return m;
}
