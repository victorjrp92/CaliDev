"use client";

import { useState } from "react";
import { METODOS_PAGO, NOMBRE_METODO_PAGO } from "@/lib/crm/categorias-finanzas";
import { paraInputFecha } from "@/lib/crm/formato";

/** Método y fecha de un pago al vendedor (comisión o premios). */
export function FormPago({ enviando, alPagar }: { enviando: boolean; alPagar: (d: { metodo: string; fecha?: string }) => void }) {
  const [metodo, setMetodo] = useState("transferencia");
  const [dia, setDia] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); alPagar({ metodo, ...(dia ? { fecha: dia } : {}) }); }} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-[12.5px] text-[var(--texto-2)]">Método
        <select value={metodo} onChange={(e) => setMetodo(e.target.value)} className="campo !min-h-9 !py-1 !text-[14px]">
          {METODOS_PAGO.map((m) => <option key={m} value={m}>{NOMBRE_METODO_PAGO[m]}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[12.5px] text-[var(--texto-2)]">Fecha del pago (vacía = hoy)
        <input type="date" value={dia} max={paraInputFecha(new Date())} onChange={(e) => setDia(e.target.value)} className="campo !min-h-9 !py-1 !text-[14px]" />
      </label>
      <button type="submit" disabled={enviando} className="boton-chico w-fit" data-tono="si">{enviando ? "Guardando…" : "Confirmar pago"}</button>
    </form>
  );
}
