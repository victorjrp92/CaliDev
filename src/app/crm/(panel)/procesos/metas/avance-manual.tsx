"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Escribir cuánto va una meta que el CRM no puede medir. */
export function AvanceManual({ id, actual }: { id: number; actual: number }) {
  const [v, setV] = useState(String(actual));
  const { enviando, error, correr } = useAccion();
  return (
    <form onSubmit={(e) => { e.preventDefault(); correr(() => llamar("PATCH", `/metas/${id}`, { actual: v })); }} className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2"><span className="nota">Vamos en</span>
        <input required type="number" min={0} step="any" value={v} onChange={(e) => setV(e.target.value)} className="campo !w-28" />
      </label>
      <button type="submit" disabled={enviando || v === String(actual)} className="boton-chico" data-tono="si">Actualizar</button>
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </form>
  );
}
