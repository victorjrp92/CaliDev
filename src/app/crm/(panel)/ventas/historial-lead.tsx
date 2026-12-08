import { fechaHora } from "@/lib/crm/formato";
import type { Hito } from "@/lib/crm/personas";

const recortar = (t: string, max: number) => (t.length > max ? `${t.slice(0, max).trimEnd()}…` : t);

/** Lo que ha pasado con la persona del lead, lo más nuevo primero: correos, notas, etapas, citas, contratos. */
export function HistorialLead({ hitos, largo = 160, plano = false }: { hitos: Hito[]; largo?: number; plano?: boolean }) {
  return (
    <ol className={`${plano ? "" : "bloque "}flex flex-col divide-y divide-[var(--linea)]`}>
      {hitos.map((h, i) => (
        <li key={`${h.entidad}-${h.entidad_id}-${h.at}-${i}`} className="min-w-0 px-4 py-2.5 text-[14px]">
          <span className="block break-words font-medium [overflow-wrap:anywhere]">{h.titulo}</span>
          <span className="nota block">{fechaHora(h.at)}</span>
          {h.detalle && <span className="mt-0.5 block break-words text-[13.5px] text-[var(--texto-2)] [overflow-wrap:anywhere]">{recortar(h.detalle, largo)}</span>}
        </li>
      ))}
    </ol>
  );
}
