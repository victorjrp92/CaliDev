"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Borra un gasto suelto tras confirmar; si viene de un fijo o suscripción (`omitir`) solo lo omite ese mes. */
export function BorrarGasto({ id, omitir = false }: { id: number; omitir?: boolean }) {
  const [confirmando, setConfirmando] = useState(false);
  const { enviando, error, correr } = useAccion();
  const borrar = () => correr(() => llamar("DELETE", `/gastos/${id}`, undefined, { clave: crypto.randomUUID() }));
  return (
    <div className="flex flex-col gap-1.5">
      {confirmando ? (
        <div className="flex gap-2">
          <button type="button" disabled={enviando} onClick={borrar} className="boton-chico" data-tono="no">{enviando ? "Un momento…" : omitir ? "Sí, omitir" : "Sí, borrar"}</button>
          <button type="button" disabled={enviando} onClick={() => setConfirmando(false)} className="boton-chico">No</button>
        </div>
      ) : <button type="button" onClick={() => setConfirmando(true)} className="boton-chico" data-tono="no">{omitir ? "Omitir este mes" : "Borrar"}</button>}
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
