import { cuando, fechaHora } from "@/lib/crm/formato";
import type { Prospecto } from "@/lib/crm/prospeccion/prospectos";
import { venceEl } from "@/lib/crm/prospeccion/reparto";
import { FilaEnlace } from "../fila-enlace";

/** Las empresas que toca llamar, primero la que antes cambia de manos. */
export function PanelLlamadas({ lista, ahora }: { lista: Prospecto[]; ahora: Date }) {
  if (!lista.length) return null;
  return (
    <section className="panel min-w-0 overflow-hidden pb-1" aria-labelledby="t-llamadas">
      <div className="flex items-baseline gap-2 px-[18px] pb-1.5 pt-4">
        <h2 id="t-llamadas" className="titulo-2">Para llamar</h2>
        <span className="num text-[var(--texto-2)]">{lista.length}</span>
      </div>
      {lista.slice(0, 5).map((p) => {
        const vence = p.reasignado === 2 ? null : venceEl(p.plazo_desde!).toISOString();
        const v = vence && cuando(vence, ahora);
        return <FilaEnlace key={p.id} href="/crm/prospectos" titulo={p.nombre} detalle={`${p.ciudad}${vence ? ` · llamar antes del ${fechaHora(vence)}` : ""}`} alerta={!!v && (v.vencido || v.texto === "hoy")} />;
      })}
    </section>
  );
}
