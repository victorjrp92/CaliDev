import Link from "@/app/crm/(panel)/enlace";
import { cantidad, NOMBRE_ESTADO, PROCESOS_META } from "@/lib/crm/metas-reglas";
import type { MesReporte } from "@/lib/crm/metas-reporte";
import { nombreMes } from "../../finanzas/fechas";

/** Un mes del reporte: la tabla de metas y, debajo, las tareas que faltaron. */
export function MesDelReporte({ m }: { m: MesReporte }) {
  const incompletas = m.metas.filter((x) => x.pendientes.length || x.pasadas.length);
  return (
    <section className="bloque reporte-mes" aria-label={nombreMes(m.mes)}>
      <div className="panel-cabeza">
        <h2 className="titulo-2"><Link href={`/crm/procesos/metas?mes=${m.mes}`} className="capitalize-first">{nombreMes(m.mes)}</Link></h2>
        <span className="nota">{m.cerrado ? `${m.cumplidas} de ${m.metas.length} cumplidas` : "Mes sin cerrar"}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="tabla">
          <thead><tr><th>Meta</th><th>Planeado</th><th>Logrado</th><th>Resultado</th><th>{m.cerrado ? "Qué faltó" : "Qué falta"}</th><th className="der">Tareas</th></tr></thead>
          <tbody>
            {m.metas.map((x) => {
              const e = NOMBRE_ESTADO[x.estado];
              return (
                <tr key={x.id}>
                  <td><span className="fuerte block">{x.nombre}</span><span className="nota">{PROCESOS_META.find((p) => p.clave === x.proceso)?.nombre} · {x.responsable ?? "Todo el equipo"}</span></td>
                  <td>{cantidad(x, x.planeado)}{x.planeado !== x.objetivo && <span className="nota block">Se cambió a {cantidad(x, x.objetivo)}</span>}</td>
                  <td>{x.actual === null ? "Sin dato" : cantidad(x, x.actual)}{x.cumplimiento !== null && <span className="nota block">{x.cumplimiento} %</span>}</td>
                  <td><span className="chip" data-tono={e.tono}>{e.texto}</span></td>
                  <td>{x.falta ?? "Nada"}</td>
                  <td className="der">{x.tareas_total ? `${x.tareas_hechas} de ${x.tareas_total}` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {incompletas.length > 0 && (
        <div className="reporte-faltan">
          <h3 className="titulo-3">{m.cerrado ? "Tareas que no se hicieron" : "Tareas por hacer"}</h3>
          {incompletas.map((x) => (
            <div key={x.id}>
              <p className="nota">{x.nombre}</p>
              <ul>
                {x.pendientes.map((t) => <li key={t.id}>{t.titulo}<span className="nota"> · {[t.etapa, t.asignada ?? "sin asignar", t.dias_quieta && `${t.dias_quieta} días sin moverse`].filter(Boolean).join(" · ")}</span></li>)}
                {x.pasadas.map((t, i) => <li key={`p${i}`}>{t}<span className="nota"> · pasó a otro mes</span></li>)}
              </ul>
            </div>
          ))}
        </div>
      )}
      {m.quitadas.length > 0 && <p className="nota px-[18px] pb-4">Se quitaron con el mes en marcha: {m.quitadas.join(", ")}.</p>}
    </section>
  );
}
