import Link from "@/app/crm/(panel)/enlace";
import { cuando, hora } from "@/lib/crm/formato";
import type { VentasHoy } from "@/lib/crm/hoy-ventas";
import { FilaEnlace } from "../fila-enlace";
import { BorradoresListos } from "./borradores-listos";

const recortar = (t: string, max = 80) => (t.length > max ? `${t.slice(0, max).trimEnd()}…` : t);

/**
 * Lo que un vendedor mira al empezar el día: borradores listos, quién respondió y espera, qué
 * vence hoy, quién no tiene oportunidad y cómo va su semana. Un grupo vacío no
 * aparece; la semana siempre.
 */
export function PanelVentas({ v, ahora, equipo, puedeEnviar, puedeDescartar }: { v: VentasHoy; ahora: Date; equipo: boolean; puedeEnviar: boolean; puedeDescartar: boolean }) {
  const semana = [
    { n: v.semana.contactados, t: "Contactados" },
    { n: v.semana.respondieron, t: "Respondieron" },
    { n: v.semana.reuniones, t: "Reuniones" },
    { n: v.semana.propuestas, t: "Propuestas" },
    { n: v.semana.ganados, t: "Ganados" },
  ];
  return (
    <section className="panel min-w-0 overflow-hidden pb-1" aria-labelledby="t-ventas">
      <div className="px-[18px] pb-0.5 pt-4">
        <h2 id="t-ventas" className="titulo-2">Ventas</h2>
      </div>

      {!!v.borradores.length && <BorradoresListos borradores={v.borradores} puedeEnviar={puedeEnviar} puedeDescartar={puedeDescartar} />}

      {!!v.respondieron.length && (
        <>
          <h3 className="subgrupo"><span>Respondieron y no les has contestado</span><span className="num">{v.respondieron.length}</span></h3>
          {v.respondieron.slice(0, 8).map((r) => (
            <FilaEnlace key={r.persona_id} href={r.oportunidad_id ? `/crm/ventas/${r.oportunidad_id}` : `/crm/contactos/${r.persona_id}`}
              titulo={r.persona} detalle={`${r.asunto ? recortar(r.asunto) : recortar(r.cuerpo)} · ${cuando(r.at, ahora).texto}`} />
          ))}
        </>
      )}

      {!!v.vencen_hoy.length && (
        <>
          <h3 className="subgrupo"><span>Vence hoy</span><span className="num">{v.vencen_hoy.length}</span></h3>
          {v.vencen_hoy.slice(0, 8).map((o) => (
            <FilaEnlace key={o.id} href={`/crm/ventas/${o.id}`} titulo={o.proximo_paso || o.titulo}
              detalle={`${o.persona ?? o.empresa ?? o.titulo} · ${hora(o.proximo_paso_at)}`} />
          ))}
        </>
      )}

      {!!v.sin_oportunidad.total && (
        <>
          <h3 className="subgrupo"><span>Contactos sin oportunidad</span><span className="num">{v.sin_oportunidad.total}</span></h3>
          {v.sin_oportunidad.primeras.slice(0, 6).map((p) => (
            <div key={p.persona_id} className="flex min-w-0 items-center gap-1 pr-4">
              <div className="min-w-0 flex-1">
                <FilaEnlace href={`/crm/contactos/${p.persona_id}`} titulo={p.persona} detalle={p.empresa ?? "Sin empresa"} />
              </div>
              <Link href={`/crm/ventas?nueva=1&persona=${p.persona_id}`} className="boton-chico shrink-0">Crear oportunidad</Link>
            </div>
          ))}
        </>
      )}

      <h3 className="subgrupo"><span>{equipo ? "La semana del equipo" : "Tu semana"}</span></h3>
      <div className="flex flex-wrap gap-5 px-[18px] pb-4 pt-2">
        {semana.map((p) => (
          <div key={p.t} className="flex min-w-0 flex-[1_1_90px] flex-col gap-1">
            <span className="numero-grande">{p.n}</span>
            <span className="nota">{p.t}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
