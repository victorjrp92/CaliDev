import { diasDesde } from "@/lib/crm/etapas-guia";
import { cuando, fechaHora } from "@/lib/crm/formato";
import type { Hoy } from "@/lib/crm/hoy";
import { etapaInicial, procesoDe } from "@/lib/crm/procesos";
import { FilaEnlace } from "../fila-enlace";
import { FilaQuieta } from "./fila-quieta";
import { FilaTarea } from "./fila-tarea";

/**
 * Lo que pide una decisión hoy: próximos pasos vencidos, quien se está
 * enfriando en su etapa, aprobaciones, tareas del día, las que nadie mueve y,
 * al empezar el mes, cómo cerraron las metas del anterior.
 * Un grupo que el rol no puede ver no aparece; si todo está al día, se dice.
 */
export function PanelAtencion({ h, yo, tareas, quietas }: { h: Hoy; yo: number; tareas: Hoy["tareas"]; quietas: Hoy["tareas_quietas"] }) {
  const ahora = new Date(h.ahora);
  const vencidas = h.oportunidades_vencidas ?? [];
  const frias = h.enfriandose ?? [];
  const aprob = h.aprobaciones;
  const cierre = h.cierre_metas;
  const nada = !vencidas.length && !frias.length && !aprob?.total && !tareas?.length && !quietas?.length && !cierre;
  return (
    <section className="panel min-w-0 flex-[2_1_320px] overflow-hidden pb-1" aria-labelledby="t-atencion">
      <div className="px-[18px] pb-0.5 pt-4">
        <h2 id="t-atencion" className="titulo-2">Pide tu atención</h2>
      </div>
      {nada && <p className="nota px-[18px] py-4">Todo al día: nada vencido, nada esperando decisión.</p>}

      {cierre && (
        <>
          <h3 className="subgrupo"><span>Cierre de mes</span></h3>
          <FilaEnlace href={`/crm/procesos/reporte?desde=${cierre.mes}&hasta=${cierre.mes}`} titulo={`Metas de ${cierre.nombre}: ${cierre.cumplidas} de ${cierre.metas} cumplidas`}
            detalle={cierre.pendientes ? `${cierre.pendientes} ${cierre.pendientes === 1 ? "tarea quedó abierta" : "tareas quedaron abiertas"} · ver el reporte` : "Ver el reporte"} />
        </>
      )}

      {!!vencidas.length && (
        <>
          <h3 className="subgrupo"><span>Próximo paso vencido</span><span className="num">{vencidas.length}</span></h3>
          {vencidas.slice(0, 6).map((o) => (
            <FilaEnlace key={o.id} href={`/crm/ventas/${o.id}`} titulo={o.proximo_paso || o.titulo} alerta
              detalle={`${o.persona ?? o.empresa ?? o.titulo} · debía ${cuando(o.proximo_paso_at, ahora).texto}`} />
          ))}
        </>
      )}

      {!!frias.length && (
        <>
          <h3 className="subgrupo"><span>Se están enfriando</span><span className="num">{frias.length}</span></h3>
          {frias.slice(0, 6).map((t) => (
            <FilaEnlace key={`${t.href}`} href={t.href} titulo={`${t.titulo}: ${t.estrategia}`} alerta={t.frio === "vencido"}
              detalle={`${t.nombreEtapa} · ${t.dias} días (límite ${t.limite})`} />
          ))}
        </>
      )}

      {!!aprob?.total && (
        <>
          <h3 className="subgrupo"><span>Aprobaciones pendientes</span><span className="num">{aprob.total}</span></h3>
          {aprob.primeras.slice(0, 4).map((p) => (
            <FilaEnlace key={p.id} href={`/crm/aprobaciones#a${p.id}`} titulo={p.vista_previa || p.tipo}
              detalle={`${p.tipo} · lo pide ${p.solicitante ?? "—"} · ${fechaHora(p.created_at)}`} />
          ))}
        </>
      )}

      {!!tareas?.length && (
        <>
          <h3 className="subgrupo"><span>Tareas que vencen hoy</span><span className="num">{tareas.length}</span></h3>
          {tareas.map((t) => <FilaTarea key={t.id} t={t} yo={yo} ahora={ahora} />)}
        </>
      )}

      {!!quietas?.length && (
        <>
          <h3 className="subgrupo"><span>Tareas que no se mueven</span><span className="num">{quietas.length}</span></h3>
          {quietas.slice(0, 8).map((t) => {
            const p = procesoDe(t.area)!;
            const etapa = p.etapas.find((e) => e.clave === (t.etapa ?? etapaInicial(p)))?.nombre;
            return (
              <FilaQuieta key={t.id} id={t.id} titulo={t.titulo} href={`/crm/procesos/${t.area}?tarea=${t.id}`}
                detalle={[`${diasDesde(t.etapa_at ?? t.created_at, ahora)} días en ${etapa}`, p.nombre, t.meta && `empuja «${t.meta}»`, t.asignada_a === yo ? null : (t.asignada ?? "sin asignar")].filter(Boolean).join(" · ")} />
            );
          })}
          {quietas.length > 8 && <p className="nota px-[18px] py-2">Y {quietas.length - 8} más: están en Procesos, con el filtro «Quietas».</p>}
        </>
      )}
    </section>
  );
}
