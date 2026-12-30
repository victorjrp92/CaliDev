"use client";

import { useState } from "react";
import { FalloApi, llamar } from "@/lib/crm/llamar";
import { useRefrescar } from "@/lib/crm/refresco";
import { useAccion } from "@/lib/crm/use-accion";

/** Cancelar un acuerdo que espera firma: pide el motivo y confirma; las cuotas vuelven a la normalidad. */
export function CancelarAcuerdo({ id }: { id: number }) {
  const refrescar = useRefrescar();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const { enviando, error, setError, correr } = useAccion();

  async function cancelar(ev: React.FormEvent) {
    ev.preventDefault();
    if (!motivo.trim()) return setError("Di por qué se cancela el acuerdo.");
    await correr(async () => {
      try {
        return await llamar("PATCH", `/acuerdos/${id}`, { accion: "cancelar", motivo: motivo.trim() }, { clave: crypto.randomUUID() });
      } catch (e) {
        // Ya lo firmó: el acuerdo quedó aplicado, así que la página debe mostrarlo así.
        if (e instanceof FalloApi && e.error.codigo === "ya_firmado") refrescar();
        throw e;
      }
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <button type="button" className="boton-chico w-fit" data-tono="no" aria-expanded={abierto} onClick={() => { setError(null); setAbierto(!abierto); }}>Cancelar acuerdo</button>
      {abierto && (
        <form onSubmit={cancelar} className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-[12.5px] text-[var(--texto-2)]">Motivo
            <input value={motivo} maxLength={500} onChange={(e) => setMotivo(e.target.value)} className="campo !min-h-9 !py-1 !text-[14px]" />
          </label>
          <button type="submit" disabled={enviando} className="boton-chico w-fit" data-tono="no">{enviando ? "Cancelando…" : "Confirmar cancelación"}</button>
        </form>
      )}
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
