import Link from "@/app/crm/(panel)/enlace";
import type { Proyecto } from "@/lib/crm/proyectos";
import { AvanceArranque } from "./avance-arranque";
import { PillEstado } from "./pill-estado";

/** Un cliente en la lista: nombre y estado; debajo, producto, responsable, arranque e incidencias abiertas. */
export function FilaProyecto({ p }: { p: Proyecto }) {
  const detalle = [p.producto, p.empresa && p.empresa !== p.nombre ? p.empresa : null, p.responsable ? `a cargo de ${p.responsable}` : "sin responsable"].filter(Boolean).join(" · ");
  return (
    <Link href={`/crm/clientes/${p.id}`} className="flex items-center gap-3 px-4 py-3 text-[var(--texto)] hover:bg-[var(--hover)] hover:text-[var(--texto)]">
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2"><span className="fuerte">{p.nombre}</span><PillEstado estado={p.estado} /></span>
        <span className="nota break-words">{detalle}</span>
        {(p.arranque || p.incidencias_abiertas > 0) && (
          <span className="flex flex-wrap items-center gap-3">
            {p.arranque && <span className="inline-flex items-center gap-2"><span className="nota">Arranque</span><AvanceArranque a={p.arranque} /></span>}
            {p.incidencias_abiertas > 0 && <span className="chip" data-tono="alerta">{p.incidencias_abiertas} {p.incidencias_abiertas === 1 ? "incidencia abierta" : "incidencias abiertas"}</span>}
          </span>
        )}
      </span>
      <span aria-hidden className="text-[var(--texto-2)]">›</span>
    </Link>
  );
}
