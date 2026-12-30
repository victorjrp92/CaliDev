import { fechaHora } from "@/lib/crm/formato";
import type { Producto } from "@/lib/crm/prospeccion/productos";
import type { Prospecto } from "@/lib/crm/prospeccion/prospectos";
import { AccionesLlamada } from "./acciones-llamada";
import { EncabezadoProspecto } from "./encabezado-prospecto";

type Props = { p: Prospecto; producto: Producto | null; vence: Date | null; esMia: boolean; motivos: Record<string, string>; intentos: number; puedeEscribir: boolean };

/** Una empresa para llamar: el teléfono, cómo abrir la conversación, hasta cuándo es suya y qué pasó. */
export function FilaLlamada({ p, producto, vence, esMia, motivos, intentos, puedeEscribir }: Props) {
  return (
    <li className="bloque flex min-w-0 flex-col gap-3 px-[18px] py-4">
      <EncabezadoProspecto p={p} producto={producto?.nombre ?? p.producto} />
      {p.resumen && <p className="min-w-0 break-words text-[14px]">{p.resumen}</p>}
      {producto && (
        <div className="min-w-0 max-w-[68ch] text-[14px] leading-relaxed">
          <p className="break-words"><span className="fuerte">Para abrir: </span>{producto.llamada}</p>
          <details className="mt-1.5">
            <summary className="w-fit cursor-pointer font-medium text-[var(--acento-texto)] underline-offset-4 hover:underline">Si pregunta más</summary>
            <p className="mt-1.5 break-words">{producto.prueba}</p>
          </details>
        </div>
      )}
      <p className="nota break-words">
        {!esMia && `La tiene ${p.asignado}. `}
        {vence ? `Si nadie marca qué pasó, pasa a otra persona el ${fechaHora(vence.toISOString())}.` : "Sin plazo: ya pasó por el equipo."}
        {p.no_contesta > 0 && ` Sin contestar ${p.no_contesta} de ${intentos} llamadas.`}
      </p>
      <AccionesLlamada id={p.id} telefono={p.telefono!} motivos={motivos} puedeEscribir={puedeEscribir} />
    </li>
  );
}
