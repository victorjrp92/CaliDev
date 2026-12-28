"use client";

import Link from "@/app/crm/(panel)/enlace";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Una tarea que nadie mueve: se abre para moverla, o se pospone el aviso si es normal que espere. */
export function FilaQuieta({ id, titulo, href, detalle }: { id: number; titulo: string; href: string; detalle: string }) {
  const { enviando, error, correr } = useAccion();
  return (
    <div className="fila !items-start">
      <span className="flex min-w-0 flex-1 flex-col">
        <Link href={href} className="fuerte">{titulo}</Link>
        <span className="nota">{detalle}</span>
        {error && <span role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</span>}
      </span>
      <span className="flex shrink-0 flex-wrap justify-end gap-2">
        <button type="button" disabled={enviando} onClick={() => correr(() => llamar("PATCH", `/tareas/${id}`, { accion: "posponer" }))} className="boton-chico">Avisar en 3 días</button>
        <Link href={href} className="boton-chico">Mover</Link>
      </span>
    </div>
  );
}
