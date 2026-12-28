"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Llenar un mes vacío: con las metas del anterior o con las sugeridas. */
export function CopiarMetas({ mes, previo }: { mes: string; previo: { mes: string; nombre: string } | null }) {
  const { enviando, error, correr } = useAccion();
  const copiar = (desde: string) => correr(() => llamar("POST", "/metas/copiar", { mes, desde }));
  return (
    <div className="flex flex-wrap items-center gap-2">
      {previo && <button type="button" disabled={enviando} onClick={() => copiar(previo.mes)} className="boton-principal">Copiar las de {previo.nombre}</button>}
      <button type="button" disabled={enviando} onClick={() => copiar("ejemplo")} className={previo ? "boton-secundario" : "boton-principal"}>Empezar con las sugeridas</button>
      {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
