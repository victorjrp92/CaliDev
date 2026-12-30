"use client";

import { useState } from "react";
import type { Redaccion } from "@/lib/crm/agentes/redactor";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Corre el agente redactor sin esperar al lunes y cuenta qué hizo. */
export function EscribirAhora() {
  const [hecha, setHecha] = useState<Redaccion | null>(null);
  const { enviando, error, correr } = useAccion();

  async function escribir() {
    setHecha(null);
    const r = await correr(() => llamar<{ corrida: Redaccion }>("POST", "/articulos/escribir", {}, { clave: crypto.randomUUID() }));
    if (r) setHecha(r.corrida);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={enviando} onClick={escribir} className="boton-secundario">{enviando ? "Escribiendo… tarda hasta tres minutos" : "Escribir ahora"}</button>
      <p role="status" className="nota min-w-0 break-words">
        {hecha && [
          hecha.investigado && `Buscó temas para ${hecha.investigado} (${hecha.costo_usd.toFixed(2)} USD): ${hecha.temas} nuevos.`,
          hecha.articulo && `Escribió «${hecha.articulo.titulo}».`,
          hecha.pausa,
        ].filter(Boolean).join(" ")}
      </p>
      {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
