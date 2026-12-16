import Link from "@/app/crm/(panel)/enlace";
import type { Comision } from "@/lib/crm/comisiones";
import { fecha, plata } from "@/lib/crm/formato";
import { AccionesComision } from "./acciones-comision";

/** Una fila de la tabla del dueño; las acciones salen solo en pactadas y por pagar, y a quien configura comisiones. */
export function FilaComision({ c, conAcciones }: { c: Comision; conAcciones: boolean }) {
  return (
    <tr>
      <td>
        <Link href={`/crm/ventas/${c.oportunidad_id}`} className="font-medium text-[var(--acento-texto)] underline-offset-4 hover:underline">{c.oportunidad}</Link>
        <span className="nota block">{c.empresa ?? "Sin empresa"} · {c.vendedor}</span>
      </td>
      <td className="der num fuerte">{plata(c.valor_cop)}</td>
      <td>
        {c.primer_pago_at ? <><span className="nota block">Primer pago</span><span className="num">{fecha(c.primer_pago_at)}</span></> : <span className="nota">—</span>}
        {c.estado === "anulada" && c.anulada_motivo && <span className="nota block max-w-[220px] truncate" title={c.anulada_motivo}>{c.anulada_motivo}</span>}
      </td>
      {conAcciones && <td>{(c.estado === "pactada" || c.estado === "por_pagar") && <AccionesComision id={c.id} estado={c.estado} />}</td>}
    </tr>
  );
}
