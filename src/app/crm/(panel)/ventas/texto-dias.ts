import { fecha } from "@/lib/crm/formato";
import type { Tarjeta } from "@/lib/crm/tablero";

/** Lo que dice la pastilla de días: la cita si la espera, si no «3 d de 5». */
export function textoDias(t: Pick<Tarjeta, "cita" | "dias" | "limite">): string {
  if (t.cita) return fecha(t.cita);
  if (t.dias === 0) return "hoy";
  return t.limite ? `${t.dias} d de ${t.limite}` : `${t.dias} d`;
}
