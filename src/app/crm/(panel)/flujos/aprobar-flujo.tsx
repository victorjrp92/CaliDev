"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import type { TipoFlujo } from "@/lib/crm/flujos-textos";

/** Victor aprueba la versión que está viendo: desde ahí el agente puede enviar solo. */
export function AprobarFlujo({ tipo, version }: { tipo: TipoFlujo; version: number }) {
  const { enviando, error, correr } = useAccion();
  const aprobar = () => correr(() => llamar("POST", `/flujos/${tipo}/aprobar`, { version }, { clave: crypto.randomUUID() }));
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      <button type="button" disabled={enviando} onClick={aprobar} className="boton-secundario">{enviando ? "Aprobando…" : "Aprobar versión"}</button>
      {error && <p role="alert" className="min-w-0 break-words text-[14px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
