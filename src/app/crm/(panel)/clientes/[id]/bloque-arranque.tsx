import Link from "@/app/crm/(panel)/enlace";
import type { ResumenArranque } from "@/lib/crm/proyectos";
import { fecha } from "@/lib/crm/formato";
import { CopiarEnlace } from "../../contratos/[id]/copiar-enlace";
import { AvanceArranque } from "../avance-arranque";
import { CrearArranque } from "./crear-arranque";

type Props = { id: number; arranque: ResumenArranque | null; escribir: boolean; plantillas: { id: string; nombre: string }[]; sugerida: string };

/** El formulario de arranque del cliente: cuánto lleva, sus respuestas y el enlace para mandárselo. */
export function BloqueArranque({ id, arranque, escribir, plantillas, sugerida }: Props) {
  if (!arranque) {
    return (
      <div className="bloque px-[18px] py-4">
        {escribir ? <CrearArranque id={id} plantillas={plantillas} sugerida={sugerida} /> : <p className="nota">Todavía no tiene formulario de arranque.</p>}
      </div>
    );
  }
  return (
    <div className="bloque flex flex-wrap items-center justify-between gap-3 px-[18px] py-4">
      <span className="flex min-w-0 flex-col gap-1">
        <span className="fuerte">{arranque.producto}</span>
        <span className="nota">Creado {fecha(arranque.created_at)}{arranque.enviado_at ? "" : " · el cliente lo va llenando"}</span>
        <AvanceArranque a={arranque} />
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <Link href={`/crm/clientes/arranques/${arranque.id}`} className="boton-chico">Ver respuestas</Link>
        <CopiarEnlace enlace={arranque.enlace} />
      </span>
    </div>
  );
}
