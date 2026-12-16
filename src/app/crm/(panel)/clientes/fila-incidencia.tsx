import Link from "@/app/crm/(panel)/enlace";
import type { Incidencia } from "@/lib/crm/proyectos";
import { fechaHora } from "@/lib/crm/formato";
import { AccionesIncidencia } from "./acciones-incidencia";

const TIPO = { incidencia: "Incidencia", soporte: "Soporte", deploy: "Deploy" } as const;
const SEVERIDAD = { alta: "alerta", media: "info", baja: undefined } as const;

/** Una incidencia, un pedido de soporte o un deploy registrado; con el cliente si se lista fuera de su ficha. */
export function FilaIncidencia({ i, conCliente = false, escribir }: { i: Incidencia; conCliente?: boolean; escribir: boolean }) {
  const quien = [i.asignada ? `a cargo de ${i.asignada}` : null, `abierta ${fechaHora(i.created_at)}`].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="chip">{TIPO[i.tipo]}</span>
            {i.tipo !== "deploy" && <span className="chip" data-tono={SEVERIDAD[i.severidad]}>Severidad {i.severidad}</span>}
            {i.estado === "resuelta" && i.tipo !== "deploy" && <span className="chip" data-tono="verde">Resuelta</span>}
          </span>
          <span className="fuerte break-words">{i.titulo}</span>
          {conCliente && <Link href={`/crm/clientes/${i.proyecto_id}`} className="text-[13px] font-medium underline-offset-4 hover:underline">{i.proyecto}</Link>}
          {i.detalle && <span className="whitespace-pre-wrap text-[14px]">{i.detalle}</span>}
          <span className="nota">{i.tipo === "deploy" ? `Registrado ${fechaHora(i.created_at)}` : quien}</span>
          {i.resolucion && i.tipo !== "deploy" && <span className="nota whitespace-pre-wrap">Resuelta {fechaHora(i.resuelta_at)}: {i.resolucion}</span>}
        </span>
        {escribir && i.tipo !== "deploy" && i.estado === "resuelta" && <AccionesIncidencia id={i.id} estado={i.estado} />}
      </div>
      {escribir && i.estado === "abierta" && <div className="flex"><AccionesIncidencia id={i.id} estado={i.estado} /></div>}
    </li>
  );
}
