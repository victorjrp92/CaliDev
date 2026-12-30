import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "../actor";
import { auditar } from "../auditoria";
import { exigir } from "../guardia";
import { pasarAVentas, porId, type Prospecto, yaCambio } from "./prospectos";

/** Qué pasó al llamar. Los motivos de «no sirve» corrigen la búsqueda (aprendizaje.ts). */
export const RESULTADOS = { no_contesta: "No contesta", interesado: "Interesado", no_sirve: "No sirve" } as const;
export type Resultado = keyof typeof RESULTADOS;
export const esResultado = (v: unknown): v is Resultado => typeof v === "string" && Object.hasOwn(RESULTADOS, v);

export const MOTIVOS = {
  no_es_tipo: "No es el tipo de empresa que buscamos",
  muy_pequeno: "Es muy pequeña",
  ya_tiene_software: "Ya tiene un sistema",
  telefono_equivocado: "El teléfono no es de la empresa",
  no_le_interesa: "No le interesa",
  no_contactar: "Pidió que no la contacten más",
  otro: "Otro motivo",
} as const;
export type Motivo = keyof typeof MOTIVOS;
export const esMotivo = (v: unknown): v is Motivo => typeof v === "string" && Object.hasOwn(MOTIVOS, v);

export const INTENTOS_LLAMADA = 3;

export async function responderLlamada(actor: Actor, id: number, d: { resultado: Resultado; motivo?: Motivo | null; nota?: string | null }): Promise<Prospecto> {
  exigir(actor, "ventas:escribir");
  const antes = await porId(actor, id);
  if (antes.estado !== "listo" || !antes.asignado_a) throw yaCambio();
  const nota = d.nota || null;

  if (d.resultado === "interesado") {
    const p = await pasarAVentas(actor, antes, { etapa: "nuevo", proximoPaso: "Agendar la primera llamada con el equipo", responsableId: antes.asignado_a });
    await sql`INSERT INTO crm_prospecto_llamadas (prospecto_id, usuario_id, resultado, nota) VALUES (${id}, ${actor.usuario.id}, 'interesado', ${nota})`;
    return p;
  }

  if (d.resultado === "no_sirve") {
    if (!d.motivo) throw new ErrorCrm(400, "campo_requerido", "Elige por qué no sirve.", "motivo");
    if (d.motivo === "otro" && !nota) throw new ErrorCrm(400, "campo_requerido", "Cuenta cuál es el motivo.", "nota");
  }
  const noSirve = d.resultado === "no_sirve";
  // A la tercera sin contestar pasa al correo, si publica uno; si no, se cierra.
  const agotada = !noSirve && antes.no_contesta + 1 >= INTENTOS_LLAMADA;
  const cierra = noSirve ? [MOTIVOS[d.motivo!], nota].filter(Boolean).join(": ") : agotada && !antes.correo ? `No contestó ${INTENTOS_LLAMADA} llamadas.` : null;
  const r = await sql`
    WITH tomada AS (
      UPDATE crm_prospectos SET
        estado = CASE WHEN ${cierra}::text IS NULL THEN 'listo' ELSE 'descartado' END, motivo = ${cierra},
        asignado_a = CASE WHEN ${agotada && !cierra}::boolean THEN NULL ELSE asignado_a END,
        no_contesta = no_contesta + ${noSirve ? 0 : 1}, plazo_desde = NOW(), updated_at = NOW()
      WHERE id = ${id} AND estado = 'listo' AND asignado_a = ${antes.asignado_a} AND no_contesta = ${antes.no_contesta} RETURNING id)
    INSERT INTO crm_prospecto_llamadas (prospecto_id, usuario_id, resultado, motivo, nota)
    SELECT id, ${actor.usuario.id}, ${d.resultado}, ${noSirve ? d.motivo : null}, ${nota} FROM tomada RETURNING id`;
  if (!r.rows[0]) throw yaCambio();
  const p: Prospecto = cierra
    ? { ...antes, estado: "descartado", motivo: cierra }
    : { ...antes, no_contesta: antes.no_contesta + 1, asignado_a: agotada ? null : antes.asignado_a };
  await auditar(actor, "llamar", "prospecto", id, antes, p);
  return p;
}
