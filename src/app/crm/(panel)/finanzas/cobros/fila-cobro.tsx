import Link from "@/app/crm/(panel)/enlace";
import type { Cobro } from "@/lib/crm/cobros";
import { fecha, plata } from "@/lib/crm/formato";
import { NOMBRE_CONCEPTO } from "../constantes";
import { fechaDia } from "../fechas";
import { AccionesCobro } from "./acciones-cobro";
import { EstadoCobro } from "./estado-cobro";

/** Una fila de la tabla de cobros; las acciones solo salen en los pendientes y a quien puede escribir, y no en los apartados por un acuerdo. */
export function FilaCobro({ c, conAcciones, puedeAcordar, totalCuotas }: { c: Cobro; conAcciones: boolean; puedeAcordar: boolean; totalCuotas?: number }) {
  return (
    <tr>
      <td>
        <span className="fuerte">{c.empresa}</span>
        {c.persona && <span className="nota block">{c.persona}</span>}
      </td>
      <td>
        {NOMBRE_CONCEPTO[c.concepto]}
        {c.descripcion && <span className="nota block max-w-[220px] truncate" title={c.descripcion}>{c.descripcion}</span>}
      </td>
      <td className="der num fuerte">{plata(c.valor, c.moneda)}</td>
      <td className="der num">{plata(c.valor_cop)}</td>
      <td className="num">{fechaDia(c.vence_at)}</td>
      <td>
        <EstadoCobro c={c} />
        {c.acuerdo_pendiente_id && (
          <>
            <span className="mt-1 block"><span className="pill pill-info">{`En acuerdo N.º ${c.acuerdo_pendiente_id}`}</span></span>
            <Link href="/crm/finanzas/cobros?vista=acuerdos" className="nota block font-semibold">espera firma</Link>
          </>
        )}
        {c.acuerdo_id && c.acuerdo_cuota && (
          <span className="mt-1 block"><span className="pill pill-neutro">{`Cuota ${c.acuerdo_cuota}${totalCuotas ? ` de ${totalCuotas}` : ""} · acuerdo N.º ${c.acuerdo_id}`}</span></span>
        )}
        {c.estado === "pagado" && <span className="nota block">{fecha(c.pagado_at)}</span>}
        {c.estado === "pendiente" && c.enlace_pago && <a href={c.enlace_pago} className="nota block font-semibold" target="_blank" rel="noreferrer">Enlace de pago</a>}
        {c.estado === "anulado" && c.motivo_anulacion && <span className="nota block max-w-[200px] truncate" title={c.motivo_anulacion}>{c.motivo_anulacion}</span>}
      </td>
      {conAcciones && <td>{c.estado === "pendiente" && !c.acuerdo_pendiente_id && <AccionesCobro id={c.id} metodo={c.metodo} moneda={c.moneda} empresaId={c.empresa_id} puedeAcordar={puedeAcordar} />}</td>}
    </tr>
  );
}
