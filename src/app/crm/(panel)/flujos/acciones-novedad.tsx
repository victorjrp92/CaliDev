"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Aprobar y enviar (solo Victor, solo un borrador) o descartar una novedad. */
export function AccionesNovedad({ id, puedeAprobar, puedeDescartar }: { id: number; puedeAprobar: boolean; puedeDescartar: boolean }) {
  const { enviando, error, correr } = useAccion();
  const hacer = (accion: "aprobar" | "descartar") => correr(() => llamar("POST", `/novedades/${id}/${accion}`, {}, { clave: crypto.randomUUID() }));
  if (!puedeAprobar && !puedeDescartar) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap gap-2">
        {puedeAprobar && <button type="button" disabled={enviando} onClick={() => hacer("aprobar")} className="boton-chico" data-tono="si">Aprobar y enviar</button>}
        {puedeDescartar && <button type="button" disabled={enviando} onClick={() => hacer("descartar")} className="boton-chico" data-tono="no">Descartar</button>}
      </div>
      {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
