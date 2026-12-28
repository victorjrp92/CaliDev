import type { EstadoComision } from "@/lib/crm/comisiones";

export const NOMBRE_ESTADO_COMISION: Record<EstadoComision, string> = { pactada: "Pactada", por_pagar: "Por pagar", pagada: "Pagada", anulada: "Anulada" };

const CLASE: Record<EstadoComision, string> = { pactada: "pill-info", por_pagar: "pill-aviso", pagada: "pill-ok", anulada: "pill-neutro" };

/** Estado de una comisión en una pastilla. */
export function EstadoComision({ estado }: { estado: EstadoComision }) {
  return <span className={`pill ${CLASE[estado]}`}>{NOMBRE_ESTADO_COMISION[estado]}</span>;
}
