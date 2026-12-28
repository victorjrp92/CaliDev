"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Cierre de mes: lo abierto pasa a la misma meta del mes siguiente. */
export function PasarPendientes({ id, n }: { id: number; n: number }) {
  const { enviando, error, correr } = useAccion();
  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={enviando} onClick={() => correr(() => llamar("POST", `/metas/${id}/pasar`))} className="boton w-fit">
        Pasar {n} {n === 1 ? "tarea abierta" : "tareas abiertas"} al mes siguiente
      </button>
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
