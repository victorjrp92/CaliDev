"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** El cliente no tiene formulario de arranque: se crea con la plantilla de su producto. */
export function CrearArranque({ id, plantillas, sugerida }: { id: number; plantillas: { id: string; nombre: string }[]; sugerida: string }) {
  const [plantilla, setPlantilla] = useState(sugerida);
  const [clave] = useState(() => crypto.randomUUID());
  const { enviando, error, correr } = useAccion();
  return (
    <form onSubmit={(e) => { e.preventDefault(); correr(() => llamar("PATCH", `/proyectos/${id}`, { plantilla }, { clave })); }} className="flex flex-col gap-2">
      <p className="nota">Todavía no tiene formulario de arranque.</p>
      <span className="flex flex-wrap items-center gap-2">
        <select aria-label="Plantilla del formulario" value={plantilla} onChange={(e) => setPlantilla(e.target.value)} className="campo w-auto">
          {plantillas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
        <button type="submit" disabled={enviando} className="boton-chico" data-tono="si">{enviando ? "Creando…" : "Crear formulario"}</button>
      </span>
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </form>
  );
}
