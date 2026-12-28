import type { Flujo } from "@/lib/crm/flujos";
import { fecha } from "@/lib/crm/formato";
import { AprobarFlujo } from "./aprobar-flujo";
import { EstadoFlujo } from "./estado-flujo";
import { FormularioFlujo } from "./formulario-flujo";

/** Un flujo: a quién le escribe, en qué estado está, su texto editable y (solo Victor) su aprobación. */
export function TarjetaFlujo({ f, puedeAprobar }: { f: Flujo; puedeAprobar: boolean }) {
  const sinAprobar = f.info.envia_solo && f.aprobado_version !== f.version;
  return (
    <section className="bloque flex min-w-0 flex-col gap-4 px-[18px] py-4" aria-labelledby={`f-${f.tipo}`}>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={`f-${f.tipo}`} className="titulo-2">{f.info.nombre}</h2>
          <EstadoFlujo f={f} />
        </div>
        <p className="nota break-words">{f.info.a_quien}</p>
        <p className="nota break-words">
          {f.aprobado_at && `Aprobado por ${f.aprobador ?? "alguien del equipo"} el ${fecha(f.aprobado_at)} · `}
          {`${f.ultimos_7_dias} en los últimos 7 días`}
        </p>
      </div>
      <FormularioFlujo tipo={f.tipo} inicial={{ asunto: f.asunto, cuerpo: f.cuerpo, dias: f.dias, activo: f.activo }} info={f.info} />
      {sinAprobar && (puedeAprobar ? <AprobarFlujo tipo={f.tipo} version={f.version} /> : <p className="nota">Solo Victor aprueba los flujos.</p>)}
    </section>
  );
}
