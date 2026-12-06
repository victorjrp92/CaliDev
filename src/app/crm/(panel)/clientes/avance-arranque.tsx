import type { ResumenArranque } from "@/lib/crm/proyectos";
import { fecha } from "@/lib/crm/formato";

/** Cuánto lleva el cliente del formulario de arranque, o cuándo lo envió. */
export function AvanceArranque({ a }: { a: ResumenArranque }) {
  if (a.enviado_at) return <span className="chip" data-tono="verde">Enviado {fecha(a.enviado_at)}</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="riel w-20" aria-hidden="true"><span style={{ width: `${a.porcentaje}%` }} /></span>
      <span className="nota num">{a.porcentaje}%</span>
    </span>
  );
}
