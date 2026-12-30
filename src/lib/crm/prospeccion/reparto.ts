import { sql } from "@/lib/db";
import { type Correo, enviarCorreo, envolver, escapar } from "@/lib/delegar/correos/enviar";
import type { Actor } from "../actor";
import { diaColombia } from "../agenda";
import { actorDeAgente } from "../agentes/identidad";
import { auditar } from "../auditoria";
import { esHabil, masHorasHabiles } from "../festivos";
import { productoDe } from "./productos";
import type { Prospecto } from "./prospectos";

/**
 * Reparte las empresas calificadas entre los vendedores, cada hora de los días
 * hábiles. Si en 24 horas hábiles nadie marca qué pasó, la empresa cambia de
 * vendedor una vez; si vuelve a vencer, queda con el dueño, a quien ya no le vence.
 */
export const POR_DIA = 5;
export const HORAS_PLAZO = 24;
export const venceEl = (plazoDesde: string | Date): Date => masHorasHabiles(new Date(plazoDesde), HORAS_PLAZO);

export const SITIO = () => process.env.NEXT_PUBLIC_SITE_URL || "https://calidev.dev";

type Persona = { id: number; nombre: string; correo: string; pendientes: number; hoy: number };
type Entrega = { p: Prospecto; de: string | null };
export type Reparto = { nuevas: number; reasignadas: number; correos: number };

let enviador: (c: Correo) => Promise<boolean> = enviarCorreo;
/** Para las pruebas: ningún correo sale de verdad. */
export function usarEnviador(fn: typeof enviador | null) {
  enviador = fn ?? enviarCorreo;
}

const enHtml = (texto: string) => envolver(texto.split("\n").map((l) => (l ? `<p style="margin:0 0 4px">${escapar(l)}</p>` : "<br>")).join(""));

/** Un aviso interno por correo. Si no sale, queda en el registro: lo avisado ya está en el CRM. */
export async function avisar(para: string, asunto: string, texto: string): Promise<boolean> {
  const salio = await enviador({ para, asunto, texto, html: enHtml(texto) });
  if (!salio) console.error(`CRM prospección: no salió el aviso «${asunto}».`);
  return salio;
}

const menosCargado = (v: Persona[]) => [...v].sort((a, b) => a.pendientes - b.pendientes || a.id - b.id)[0];

/** El `turno` único por vendedor y día hace que dos corridas a la vez no pasen de POR_DIA. */
async function tomarNueva(v: Persona, dia: string, ahora: Date): Promise<Prospecto | null> {
  try {
    const r = await sql<Prospecto>`
      UPDATE crm_prospectos SET asignado_a = ${v.id}, plazo_desde = ${ahora}, repartido_a = ${v.id}, repartido_dia = ${dia}, turno = ${v.hoy + 1}, updated_at = NOW()
      WHERE id = (
        SELECT id FROM crm_prospectos WHERE estado = 'listo' AND asignado_a IS NULL AND repartido_a IS NULL AND aprobado_at IS NULL AND telefono IS NOT NULL
        ORDER BY correo IS NOT NULL, asunto IS NOT NULL, puntos DESC, id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`;
    return r.rows[0] ?? null;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return null;
    throw e;
  }
}

function avisoDe(v: Persona, lista: Entrega[]): Parameters<typeof avisar> {
  const n = lista.length === 1 ? "1 empresa" : `${lista.length} empresas`;
  const texto = [
    `Hola, ${v.nombre.split(" ")[0]}:`,
    "",
    `Tienes ${n} para llamar. Marca en el CRM qué pasó con cada una: si en ${HORAS_PLAZO} horas hábiles no hay respuesta, pasa a otra persona.`,
    "",
    ...lista.flatMap(({ p, de }) => [
      `${p.nombre} (${p.ciudad}): ${p.telefono}`,
      `${productoDe(p.producto)?.nombre ?? p.producto}. ${p.razones.join(". ")}`,
      ...(de ? [`Antes la tenía ${de}.`] : []),
      "",
    ]),
    `${SITIO()}/crm/prospectos?vista=llamar`,
  ].join("\n");
  return [v.correo, `${n} para llamar`, texto];
}

export async function repartirLeads(ahora = new Date()): Promise<Reparto> {
  const c: Reparto = { nuevas: 0, reasignadas: 0, correos: 0 };
  const { dia } = diaColombia(null, ahora);
  if (!esHabil(dia)) return c;
  const agente: Actor = await actorDeAgente("prospeccion");

  // Quien no ha aceptado su invitación (hash_clave) no puede ver nada: no se le reparte.
  const personas = (await sql<Persona & { rol: string }>`
    SELECT u.id, u.nombre, u.correo, u.rol,
      (SELECT COUNT(*)::int FROM crm_prospectos WHERE estado = 'listo' AND asignado_a = u.id) AS pendientes,
      (SELECT COALESCE(MAX(turno), 0)::int FROM crm_prospectos WHERE repartido_a = u.id AND repartido_dia = ${dia}) AS hoy
    FROM crm_usuarios u WHERE u.tipo = 'humano' AND u.activo AND u.hash_clave IS NOT NULL AND u.rol IN ('vendedor', 'dueno') ORDER BY u.id`).rows;
  const vendedores = personas.filter((u) => u.rol === "vendedor");
  const dueno = personas.find((u) => u.rol === "dueno");
  const entregas = new Map<number, { quien: Persona; lista: Entrega[] }>();
  const anotar = async (quien: Persona, p: Prospecto, de: string | null) => {
    quien.pendientes++;
    entregas.set(quien.id, { quien, lista: [...(entregas.get(quien.id)?.lista ?? []), { p, de }] });
    await auditar(agente, "asignar", "prospecto", p.id, de ? { asignado: de } : null, { asignado_a: quien.id, reasignado: p.reasignado });
  };

  const asignadas = (await sql<Prospecto & { rol: string; disponible: boolean }>`
    SELECT p.*, u.nombre AS asignado, u.rol, (u.activo AND u.hash_clave IS NOT NULL) AS disponible
    FROM crm_prospectos p JOIN crm_usuarios u ON u.id = p.asignado_a WHERE p.estado = 'listo' ORDER BY p.plazo_desde, p.id`).rows;
  for (const p of asignadas) {
    if (p.disponible && (p.rol === "dueno" || venceEl(p.plazo_desde!) > ahora)) continue;
    const otro = p.reasignado === 0 ? menosCargado(vendedores.filter((v) => v.id !== p.asignado_a)) : undefined;
    const quien = otro ?? dueno;
    if (!quien || quien.id === p.asignado_a) continue;
    // Si el vendedor respondió mientras tanto, el estado o `no_contesta` ya cambiaron y no se le quita.
    const r = await sql<Prospecto>`
      UPDATE crm_prospectos SET asignado_a = ${quien.id}, plazo_desde = ${ahora}, reasignado = ${otro ? 1 : 2}, updated_at = NOW()
      WHERE id = ${p.id} AND estado = 'listo' AND asignado_a = ${p.asignado_a} AND no_contesta = ${p.no_contesta} AND reasignado = ${p.reasignado} RETURNING *`;
    if (!r.rows[0]) continue;
    c.reasignadas++;
    await anotar(quien, r.rows[0], p.asignado);
  }

  let abiertos = vendedores;
  while ((abiertos = abiertos.filter((v) => v.hoy < POR_DIA)).length) {
    const v = [...abiertos].sort((a, b) => a.hoy - b.hoy || a.pendientes - b.pendientes || a.id - b.id)[0];
    const p = await tomarNueva(v, dia, ahora);
    if (!p) break;
    v.hoy++;
    c.nuevas++;
    await anotar(v, p, null);
  }

  for (const { quien, lista } of entregas.values()) {
    // Si el correo falla, la empresa sigue asignada y a la vista en el CRM.
    if (await avisar(...avisoDe(quien, lista))) c.correos++;
  }
  return c;
}
