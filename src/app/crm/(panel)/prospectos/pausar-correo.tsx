"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

export function PausarCorreo({ pausado }: { pausado: boolean }) {
  const { enviando, error, correr } = useAccion();
  return (
    <>
      <button type="button" disabled={enviando} onClick={() => correr(() => llamar("POST", "/prospectos/correo", { pausar: !pausado }, { clave: crypto.randomUUID() }))} className="boton-chico" data-tono={pausado ? "si" : undefined}>
        {pausado ? "Reanudar" : "Pausar"}
      </button>
      {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
    </>
  );
}
