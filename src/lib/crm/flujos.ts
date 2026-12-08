import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "./actor";
import { auditar } from "./auditoria";
import { INFO_FLUJO, type InfoFlujo, esTipoFlujo, type TipoFlujo } from "./flujos-textos";
import { exigir } from "./guardia";

/**
 * Los flujos de los agentes (spec-vendedor §7, ola 4 del 8-dic-2026). Victor
 * aprueba una versión del flujo (texto, a quién, cada cuánto); el agente
 * envía solo mientras el flujo esté activo y esa versión siga siendo la
 * actual. Cambiar asunto, cuerpo o días sube la versión: hay que aprobar de nuevo.
 */
export type Flujo = {
  tipo: TipoFlujo;
  activo: boolean;
  asunto: string;
  cuerpo: string;
  dias: number;
  version: number;
  aprobado_version: number | null;
  aprobado_por: number | null;
  aprobador: string | null;
  aprobado_at: string | null;
  updated_at: string;
  /** Correos que salieron solos por este flujo en los últimos 7 días (o borradores creados, en seguimiento). */
  ultimos_7_dias: number;
  info: InfoFlujo;
};

/** ¿Puede el agente enviar solo? Activo y con la versión actual aprobada. */
export const puedeEnviarSolo = (f: Pick<Flujo, "activo" | "version" | "aprobado_version">) => f.activo && f.aprobado_version === f.version;

type Fila = Omit<Flujo, "info">;

async function filas(tipo: string | null): Promise<Fila[]> {
  const r = await sql<Fila>`
    SELECT f.tipo, f.activo, f.asunto, f.cuerpo, f.dias, f.version, f.aprobado_version, f.aprobado_por, u.nombre AS aprobador,
      f.aprobado_at, f.updated_at,
      CASE WHEN f.tipo = 'seguimiento'
        THEN (SELECT COUNT(*) FROM crm_borradores b WHERE b.flujo = f.tipo AND b.created_at > NOW() - INTERVAL '7 days')
        ELSE (SELECT COUNT(*) FROM crm_mensajes m WHERE m.flujo = f.tipo AND m.estado = 'enviado' AND m.created_at > NOW() - INTERVAL '7 days')
      END::int AS ultimos_7_dias
    FROM crm_flujos f LEFT JOIN crm_usuarios u ON u.id = f.aprobado_por
    WHERE (${tipo}::text IS NULL OR f.tipo = ${tipo})
    ORDER BY array_position(ARRAY['seguimiento', 'adopcion', 'novedades', 'blog'], f.tipo)`;
  return r.rows;
}

const conInfo = (f: Fila): Flujo => ({ ...f, info: INFO_FLUJO[f.tipo] });

/** Sin permisos: lo usan los agentes antes de correr. */
export async function flujoPorTipo(tipo: TipoFlujo): Promise<Flujo> {
  const f = (await filas(tipo))[0];
  if (!f) throw new ErrorCrm(500, "sin_flujo", `No está el flujo ${tipo}: falta asegurarEsquema().`);
  return conInfo(f);
}

export async function listarFlujos(actor: Actor): Promise<Flujo[]> {
  exigir(actor, "contactos:leer");
  return (await filas(null)).map(conInfo);
}

function tipoDe(v: unknown): TipoFlujo {
  if (!esTipoFlujo(v)) throw new ErrorCrm(404, "no_existe", "Flujos: seguimiento, adopcion, novedades, blog.");
  return v;
}

/** Editar asunto, cuerpo o días sube la versión (queda sin aprobar). Encender o apagar no. */
export async function editarFlujo(actor: Actor, tipoDado: unknown, d: Record<string, unknown>): Promise<Flujo> {
  exigir(actor, "flujos:editar");
  const tipo = tipoDe(tipoDado);
  const antes = await flujoPorTipo(tipo);
  const txt = (k: "asunto" | "cuerpo", max: number) => {
    if (!(k in d)) return antes[k];
    const v = typeof d[k] === "string" ? (d[k] as string).trim() : "";
    if (!v) throw new ErrorCrm(400, "campo_requerido", `Falta ${k}.`, k);
    if (v.length > max) throw new ErrorCrm(400, "campo_invalido", `${k}: máximo ${max} caracteres.`, k);
    return v;
  };
  const asunto = txt("asunto", 200);
  const cuerpo = txt("cuerpo", 5000);
  let dias = antes.dias;
  if ("dias" in d) {
    const n = Number(d.dias);
    if (!Number.isInteger(n) || n < 1 || n > 90) throw new ErrorCrm(400, "campo_invalido", "dias: entero de 1 a 90.", "dias");
    dias = n;
  }
  if ("activo" in d && typeof d.activo !== "boolean") throw new ErrorCrm(400, "campo_invalido", "activo: true o false.", "activo");
  const activo = "activo" in d ? (d.activo as boolean) : antes.activo;
  const cambia = asunto !== antes.asunto || cuerpo !== antes.cuerpo || dias !== antes.dias;
  await sql`
    UPDATE crm_flujos SET asunto = ${asunto}, cuerpo = ${cuerpo}, dias = ${dias}, activo = ${activo},
      version = version + ${cambia ? 1 : 0}, updated_by = ${actor.usuario.id}, updated_at = NOW()
    WHERE tipo = ${tipo}`;
  const despues = await flujoPorTipo(tipo);
  await auditar(actor, "editar", "flujo", tipo, antes, despues);
  return despues;
}

/**
 * Aprobar una versión: solo el dueño (`flujos:aprobar`). Se pide la versión
 * que se leyó, para no aprobar un texto que otro cambió mientras tanto.
 */
export async function aprobarFlujo(actor: Actor, tipoDado: unknown, version: unknown): Promise<Flujo> {
  exigir(actor, "flujos:aprobar");
  const tipo = tipoDe(tipoDado);
  const v = Number(version);
  if (!Number.isInteger(v)) throw new ErrorCrm(400, "campo_requerido", "Falta la versión que apruebas.", "version");
  const r = await sql`
    UPDATE crm_flujos SET aprobado_version = version, aprobado_por = ${actor.usuario.id}, aprobado_at = NOW()
    WHERE tipo = ${tipo} AND version = ${v} RETURNING tipo`;
  if (!r.rows[0]) throw new ErrorCrm(409, "version_cambio", "El flujo cambió mientras lo leías: revisa el texto nuevo y aprueba otra vez.");
  const f = await flujoPorTipo(tipo);
  await auditar(actor, "aprobar", "flujo", tipo, null, { version: v, asunto: f.asunto, cuerpo: f.cuerpo, dias: f.dias });
  return f;
}
