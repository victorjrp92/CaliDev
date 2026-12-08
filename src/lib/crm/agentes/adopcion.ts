import { sql } from "@/lib/db";
import { type Cupo, contar, enviarPorFlujo, type ResultadoEnvio } from "../envio-flujo";
import { etapaCliente } from "../etapas-clientes";
import { flujoPorTipo, puedeEnviarSolo } from "../flujos";
import { listarProyectos } from "../proyectos";
import { crearTarea } from "../tareas";
import { usoDe } from "../uso";
import { actorDeAgente } from "./identidad";

/**
 * Agente de adopción (ola 4 del 8-dic-2026), sobre los proyectos activos y el
 * uso que reporta cada instalación (`crm_uso_diario`). Un paso por proyecto
 * cada `dias` como mucho:
 *
 * - «Entregado sin uso»: primero un correo de ayuda (servicio). Si a los
 *   `dias` sigue sin uso y no contestó, una tarea para llamarlo; después,
 *   otra vez correo.
 * - «En riesgo» (la usaban y dejaron): tarea de llamar, sin correo (la guía
 *   de clientes dice «llamar, no escribir»).
 *
 * La tarea va al responsable del proyecto. Proyectos pausados o sin persona no se tocan.
 */
export type ResultadoAdopcion = { omitido?: "inactivo"; revisados: number; tareas: number; correos: Partial<Record<ResultadoEnvio, number>> };

type Ultimo = { id: number; mensaje_id: number | null; tarea_id: number | null; created_at: string };

export async function cuidarAdopcion(cupo: Cupo, ahora = new Date()): Promise<ResultadoAdopcion> {
  const f = await flujoPorTipo("adopcion");
  if (!puedeEnviarSolo(f)) return { omitido: "inactivo", revisados: 0, tareas: 0, correos: {} };
  const actor = await actorDeAgente("adopcion");
  const proyectos = (await listarProyectos(actor, { estado: "activo" })).filter((p) => p.persona_id);
  const uso = await usoDe(proyectos.map((p) => p.id), ahora);
  const dia = ahora.toISOString().slice(0, 10);
  const corte = new Date(ahora.getTime() - f.dias * 864e5).toISOString();
  const resultados: ResultadoEnvio[] = [];
  let tareas = 0;
  let revisados = 0;
  for (const p of proyectos) {
    const u = uso.get(p.id)!;
    const etapa = etapaCliente({ estado: p.estado, arranqueEnviado: !!p.arranque?.enviado_at, uso7: u.uso7, usoTotal: u.total });
    if (etapa !== "sin_uso" && etapa !== "en_riesgo") continue;
    revisados++;
    const serie = `p${p.id}`;
    const ultimo = (await sql<Ultimo>`
      SELECT id, mensaje_id, tarea_id, created_at FROM crm_flujo_envios WHERE flujo = 'adopcion' AND serie = ${serie}
      ORDER BY created_at DESC, id DESC LIMIT 1`).rows[0];
    if (ultimo && new Date(ultimo.created_at).toISOString() >= corte) continue;
    const contesto = ultimo?.mensaje_id
      ? !!(await sql`SELECT 1 FROM crm_mensajes WHERE persona_id = ${p.persona_id} AND sentido = 'entrante' AND created_at > ${ultimo.created_at}`).rows[0]
      : false;

    if (etapa === "en_riesgo" || (ultimo?.mensaje_id && !contesto)) {
      // Se reserva antes de crear la tarea (tarea_id 0 = en curso), así dos corridas no crean dos.
      const r = await sql<{ id: number }>`
        INSERT INTO crm_flujo_envios (flujo, persona_id, clave, serie, tarea_id) VALUES ('adopcion', ${p.persona_id}, ${`t${p.id}:${dia}`}, ${serie}, 0)
        ON CONFLICT (flujo, persona_id, clave) DO NOTHING RETURNING id`;
      if (!r.rows[0]) continue;
      const quien = p.persona ?? p.empresa ?? p.nombre;
      const t = await crearTarea(actor, {
        titulo: etapa === "en_riesgo" ? `Llamar a ${quien}: dejó de usar ${p.producto ?? "la app"}` : `Llamar a ${quien}: no ha empezado a usar ${p.producto ?? "la app"} y no contestó el correo`,
        area: "clientes",
        entidad: "proyecto",
        entidadId: p.id,
        asignadaA: p.responsable_id,
        venceAt: dia,
      });
      await sql`UPDATE crm_flujo_envios SET tarea_id = ${t.id} WHERE id = ${r.rows[0].id}`;
      tareas++;
      continue;
    }
    const e = await enviarPorFlujo(actor, f, { personaId: p.persona_id!, clave: `c${p.id}:${dia}`, serie, variables: { producto: p.producto } }, cupo);
    resultados.push(e.resultado);
  }
  return { revisados, tareas, correos: contar(resultados) };
}
