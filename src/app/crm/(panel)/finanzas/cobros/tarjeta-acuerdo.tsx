import type { Acuerdo } from "@/lib/crm/acuerdos";
import { paraInputFecha, plata } from "@/lib/crm/formato";
import { NOMBRE_CONCEPTO } from "../constantes";
import { fechaDia } from "../fechas";
import { CancelarAcuerdo } from "./cancelar-acuerdo";
import { CompartirEnlace } from "./compartir-enlace";

const CUMPLIMIENTO = {
  al_dia: { clase: "pill-ok", texto: "Al día" },
  incumplido: { clase: "pill-aviso", texto: "Incumplido" },
  cumplido: { clase: "pill-info", texto: "Cumplido" },
} as const;

/** Estado de una cuota del acuerdo firmado: pagada, vencida sin pagar, pendiente o anulada. */
function EstadoCuota({ estado, vence, hoy }: { estado: string; vence: string; hoy: string }) {
  if (estado === "pagado") return <span className="pill pill-ok">Pagada</span>;
  if (estado === "anulado") return <span className="pill pill-neutro">Anulada</span>;
  return vence < hoy ? <span className="pill pill-aviso">Vencida</span> : <span className="pill pill-info">Pendiente</span>;
}

/** Un acuerdo de pago: estado, lo que debía y lo que paga, sus cuotas, lo que reemplaza y, si espera firma, el enlace y cancelar. */
export function TarjetaAcuerdo({ a }: { a: Acuerdo }) {
  const hoy = paraInputFecha(new Date());
  const firmado = a.estado === "firmado";
  const N = a.plan.length;
  const cumple = a.cumplimiento ? CUMPLIMIENTO[a.cumplimiento] : null;
  return (
    <article className="bloque flex min-w-0 flex-col gap-3 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="fuerte">{`Acuerdo N.º ${a.id}`}</h2>
          <p className="min-w-0 break-words"><span className="fuerte">{a.empresa}</span>{a.persona && <span className="nota block">{a.persona}</span>}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {a.estado === "esperando" && <span className="pill pill-aviso">{`Espera firma hasta ${fechaDia(a.vence_firma)}`}</span>}
          {firmado && <span className="pill pill-ok">Firmado</span>}
          {firmado && cumple && <span className={`pill ${cumple.clase}`}>{cumple.texto}</span>}
          {a.estado === "vencido" && <span className="pill pill-neutro">Vencido sin firma</span>}
          {a.estado === "cancelado" && <span className="pill pill-neutro">Cancelado</span>}
        </div>
      </div>
      {a.cierre_motivo && (a.estado === "cancelado" || a.estado === "vencido") && <p className="nota">{a.cierre_motivo}</p>}

      <p className="num text-[14px]">
        {`Debía ${plata(a.total_original, a.moneda)} · paga ${plata(a.total, a.moneda)}`}
        {Number(a.recargo) > 0 && ` (recargo ${plata(a.recargo, a.moneda)})`}
      </p>
      <p className="nota break-words">{a.motivo}</p>

      <ul className="flex flex-col gap-1.5 text-[14px]">
        {firmado
          ? a.cuotas.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="num">{`Cuota ${c.n} de ${N} · ${fechaDia(c.vence_at)} · ${plata(c.valor, a.moneda)}`}</span>
                <EstadoCuota estado={c.estado} vence={c.vence_at} hoy={hoy} />
              </li>
            ))
          : a.plan.map((c, i) => <li key={i} className="num">{`Cuota ${i + 1} de ${N} · ${fechaDia(c.vence)} · ${plata(c.valor, a.moneda)}`}</li>)}
      </ul>

      {a.originales.length > 0 && (
        <p className="nota break-words">
          {`Reemplaza: ${a.originales.map((o) => `${o.descripcion ?? NOMBRE_CONCEPTO[o.concepto as keyof typeof NOMBRE_CONCEPTO] ?? o.concepto} (${plata(o.valor, a.moneda)})`).join(" · ")}`}
        </p>
      )}

      {a.estado === "esperando" && (
        <div className="flex min-w-0 flex-col gap-3 border-t border-[var(--linea)] pt-3">
          {a.enlace && <CompartirEnlace acuerdoId={a.id} enlace={a.enlace} persona={a.persona} />}
          <CancelarAcuerdo id={a.id} />
        </div>
      )}
    </article>
  );
}
