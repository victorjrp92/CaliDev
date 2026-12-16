import Link from "@/app/crm/(panel)/enlace";
import type { ResumenArranque } from "@/lib/crm/proyectos";
import { fecha } from "@/lib/crm/formato";
import { CopiarEnlace } from "../contratos/[id]/copiar-enlace";
import { AvanceArranque } from "./avance-arranque";
import { CrearDesdeArranque } from "./crear-desde-arranque";

/** Un formulario de arranque que todavía no cuelga de ningún cliente del CRM. */
export function FilaArranqueSuelto({ a, escribir }: { a: ResumenArranque; escribir: boolean }) {
  const nombre = a.negocio || a.cliente;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <span className="flex min-w-0 flex-col gap-1">
        <span className="fuerte">{nombre}</span>
        <span className="nota">{a.producto} · {a.cliente} · creado {fecha(a.created_at)}</span>
        <AvanceArranque a={a} />
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <Link href={`/crm/clientes/arranques/${a.id}`} className="boton-chico">Ver respuestas</Link>
        <CopiarEnlace enlace={a.enlace} />
        {escribir && <CrearDesdeArranque arranqueId={a.id} nombre={nombre} />}
      </span>
    </li>
  );
}
