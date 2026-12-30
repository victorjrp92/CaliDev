"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

export function InterruptorCanal({ canal, activo }: { canal: "whatsapp" | "instagram"; activo: boolean }) {
  const { enviando, error, correr } = useAccion();
  return (
    <>
      <button type="button" disabled={enviando} className="boton-secundario boton-chico"
        onClick={() => correr(() => llamar("PATCH", "/canales", { canal, activo: !activo }, { clave: crypto.randomUUID() }))}>
        {activo ? "Apagar" : "Encender"}
      </button>
      {error && <p role="alert" className="min-w-0 break-words text-[14px] text-[var(--peligro)]">{error}</p>}
    </>
  );
}
