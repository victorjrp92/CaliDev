import Link from "@/app/crm/(panel)/enlace";
import { cuando, fecha, paraInputFecha } from "@/lib/crm/formato";
import { nombreDelMes } from "@/lib/crm/metas-reglas";
import type { EtapaProceso } from "@/lib/crm/procesos";
import type { Tarea } from "@/lib/crm/tareas";
import { EditarTarea } from "./editar-tarea";
import { MoverTarea } from "./mover-tarea";

/** La tarea abierta desde el tablero, en el panel lateral: dónde va, a qué etapa pasarla y sus datos. */
export function PanelTarea({ t, etapa, etapas, equipo, metas, escribir, cerrar }: {
  t: Tarea; etapa: string; etapas: readonly EtapaProceso[]; equipo: { id: number; nombre: string }[]; metas: { id: number; nombre: string }[]; escribir: boolean; cerrar: string;
}) {
  const e = etapas.find((x) => x.clave === etapa)!;
  const vence = cuando(t.vence_at);
  // Quien la tiene puede ya no estar activo: se conserva en la lista para no soltarla sin querer.
  const opciones = t.asignada_a && !equipo.some((u) => u.id === t.asignada_a) ? [...equipo, { id: t.asignada_a, nombre: t.asignada ?? "Otra persona" }] : equipo;
  // Lo mismo con una meta de otro mes.
  const suyas = t.meta_id && !metas.some((m) => m.id === t.meta_id) ? [...metas, { id: t.meta_id, nombre: `${nombreDelMes(t.meta_mes!)}: ${t.meta}` }] : metas;
  return (
    <>
      <Link href={cerrar} scroll={false} className="caso-velo" aria-label="Cerrar la tarea" />
      <aside className="caso" aria-label={`Tarea: ${t.titulo}`}>
        <div className="caso-cabeza">
          <h2 className="titulo-2">{t.titulo}</h2>
          <div className="flex flex-wrap gap-1.5">
            <span className="chip" data-tono="verde">{e.nombre}</span>
            <span className="chip">{t.asignada ?? "Sin asignar"}</span>
            {t.meta && <span className="chip" data-tono="info">{t.meta}</span>}
            {t.vence_at && t.estado === "abierta" && <span className="chip" data-tono={vence.vencido ? "peligro" : undefined}>{vence.vencido ? "Venció" : "Vence"} {fecha(t.vence_at)}</span>}
          </div>
          <Link href={cerrar} scroll={false} className="caso-cerrar" aria-label="Cerrar">×</Link>
        </div>
        <div className="caso-cuerpo">
          <section className="flex flex-col gap-1.5">
            <h3 className="subgrupo !p-0">Qué toca en esta etapa</h3>
            <p className="caja">{e.guia}</p>
          </section>
          {escribir ? (
            <>
              <MoverTarea id={t.id} etapa={etapa} etapas={etapas.map(({ clave, nombre }) => ({ clave, nombre }))} />
              <EditarTarea id={t.id} equipo={opciones} metas={suyas} cerrar={cerrar} abierta={t.estado === "abierta"}
                inicial={{ titulo: t.titulo, detalle: t.detalle ?? "", asignada: t.asignada_a ? String(t.asignada_a) : "", vence: paraInputFecha(t.vence_at), meta: t.meta_id ? String(t.meta_id) : "" }} />
            </>
          ) : t.detalle && <p className="caja">{t.detalle}</p>}
        </div>
      </aside>
    </>
  );
}
