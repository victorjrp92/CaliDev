"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Devuelve a la cuenta un cargo que se omitió ese mes. */
export function VolverAApuntar({ id }: { id: number }) {
  const { enviando, error, correr } = useAccion();
  return (
    <div className="flex flex-col gap-1.5">
      <button type="button" disabled={enviando} onClick={() => correr(() => llamar("PATCH", `/gastos/${id}`, { estado: "apuntado" }))} className="boton-chico" data-tono="si">
        {enviando ? "Un momento…" : "Volver a apuntar"}
      </button>
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
