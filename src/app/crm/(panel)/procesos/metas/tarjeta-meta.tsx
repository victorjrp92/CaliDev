import Link from "@/app/crm/(panel)/enlace";
import { cuando } from "@/lib/crm/formato";
import type { MetaConAvance } from "@/lib/crm/metas";
import { cantidad, medidaDe, NOMBRE_ESTADO, PROCESOS_META, RECORDATORIOS } from "@/lib/crm/metas-reglas";
import { procesoDe } from "@/lib/crm/procesos";
import { AccionesTarea } from "../../hoy/acciones-tarea";
import { AvanceManual } from "./avance-manual";
import { FormularioMeta } from "./formulario-meta";
import { PasarPendientes } from "./pasar-pendientes";
import { PlanMeta } from "./plan-meta";

/** Una meta: su resultado, el ritmo que pide, las tareas que la empujan y el plan para llegar. */
export function TarjetaMeta({ m, equipo, escribir, planear, pasado, yo }: {
  m: MetaConAvance; equipo: { id: number; nombre: string }[]; escribir: boolean; planear: boolean; pasado: boolean; yo: number;
}) {
  const e = NOMBRE_ESTADO[m.estado];
  const maximo = medidaDe(m.medida)?.sentido === "maximo";
  const actual = m.actual ?? 0;
  const pct = maximo ? 0 : Math.min(100, Math.round((actual / m.objetivo) * 100));
  const abiertas = m.tareas.filter((t) => t.estado === "abierta");
  const hechas = m.tareas.length - abiertas.length;
  const recordar = RECORDATORIOS.find((r) => r.dias === m.recordar_cada)?.nombre ?? "";
  return (
    <section className="panel meta" aria-label={m.nombre}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="chip">{PROCESOS_META.find((p) => p.clave === m.proceso)?.nombre}</span>
        <span className="chip" data-tono={e.tono}>{e.texto}</span>
        <span className="nota ml-auto">{m.responsable ?? "Todo el equipo"}</span>
      </div>
      <h2 className="titulo-2">{m.nombre}</h2>
      <div className="flex flex-col gap-2">
        <p className="m-0">
          <span className="numero-grande">{m.actual === null ? "—" : m.medida === "cobrado" ? cantidad(m, actual) : actual.toLocaleString("es-CO")}</span>{" "}
          <span className="nota text-[14px]">{maximo ? `ahora; la meta es no pasar de ${m.objetivo}` : `de ${cantidad(m, m.objetivo)}`}</span>
        </p>
        {!maximo && <span className="riel" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avance"><span style={{ width: `${pct}%` }} /></span>}
        <p className="m-0 text-[14px]">{m.indicacion}</p>
      </div>
      {m.medida === "manual" && escribir && <AvanceManual key={actual} id={m.id} actual={actual} />}

      <div>
        <h3 className="titulo-3">{m.tareas.length ? `${hechas} de ${m.tareas.length} ${m.tareas.length === 1 ? "tarea hecha" : "tareas hechas"}` : "Aún no tiene tareas"}</h3>
        {abiertas.length > 0 && (
          <ul className="meta-tareas">
            {abiertas.map((t) => {
              const v = cuando(t.vence_at);
              return (
                <li key={t.id}>
                  <span className="min-w-0 flex-1">
                    {procesoDe(t.area) ? <Link href={`/crm/procesos/${t.area}?tarea=${t.id}`}>{t.titulo}</Link> : t.titulo}
                    {t.vence_at && <span className={`nota block ${v.vencido ? "!text-[var(--peligro)]" : ""}`}>{v.vencido ? "Venció" : "Vence"} {v.texto}</span>}
                  </span>
                  {!procesoDe(t.area) && planear && <AccionesTarea id={t.id} mia={t.asignada_a === yo} />}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {pasado && escribir && abiertas.length > 0 && <PasarPendientes id={m.id} n={abiertas.length} />}
      {!pasado && planear && m.plan.length > 0 && (
        <details open={!m.tareas.length}>
          <summary className="meta-abrir">Plan para llegar: {m.plan.length} {m.plan.length === 1 ? "tarea sugerida" : "tareas sugeridas"}</summary>
          <PlanMeta key={m.plan.map((p) => p.titulo + p.vence).join("|")} id={m.id} plan={m.plan} />
        </details>
      )}
      {!pasado && escribir && (
        <details className="mt-auto">
          <summary className="meta-abrir">Editar meta <span className="nota font-normal">· Recordatorio: {recordar.toLowerCase()}</span></summary>
          <FormularioMeta key={JSON.stringify([m.nombre, m.medida, m.objetivo, m.unidad, m.proceso, m.responsable_id, m.recordar_cada])} mes={m.mes} equipo={equipo} yo={yo}
            meta={{ id: m.id, proceso: m.proceso, nombre: m.nombre, medida: m.medida, unidad: m.unidad, objetivo: m.objetivo, responsable_id: m.responsable_id, recordar_cada: m.recordar_cada }} />
        </details>
      )}
    </section>
  );
}
