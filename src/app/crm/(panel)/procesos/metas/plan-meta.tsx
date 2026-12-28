"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import type { PasoPlan } from "@/lib/crm/metas-reglas";
import { useAccion } from "@/lib/crm/use-accion";

/** El plan sugerido: se escoge qué tareas crear y se les cambia el nombre o la fecha antes de crearlas. */
export function PlanMeta({ id, plan }: { id: number; plan: PasoPlan[] }) {
  const [pasos, setPasos] = useState(() => plan.map((p) => ({ ...p, incluir: true })));
  const [clave] = useState(() => crypto.randomUUID());
  const { enviando, error, correr } = useAccion();
  const elegidos = pasos.filter((p) => p.incluir);
  const cambiar = (i: number, c: Partial<(typeof pasos)[number]>) => setPasos(pasos.map((p, j) => (j === i ? { ...p, ...c } : p)));
  const crear = (ev: React.FormEvent) => {
    ev.preventDefault();
    return correr(() => llamar("POST", `/metas/${id}/plan`, { pasos: elegidos.map(({ titulo, vence }) => ({ titulo, vence })) }, { clave }));
  };
  return (
    <form onSubmit={crear} className="flex flex-col gap-2">
      <ul className="plan">
        {pasos.map((p, i) => (
          <li key={i} data-fuera={p.incluir ? undefined : ""}>
            <input type="checkbox" checked={p.incluir} onChange={(e) => cambiar(i, { incluir: e.target.checked })} aria-label={`Incluir ${p.titulo}`} />
            <textarea required rows={1} maxLength={300} value={p.titulo} onChange={(e) => cambiar(i, { titulo: e.target.value.replace(/\n/g, " ") })} aria-label={`Tarea ${i + 1}`} className="campo" />
            <input required type="date" value={p.vence} onChange={(e) => cambiar(i, { vence: e.target.value })} aria-label={`Fecha de la tarea ${i + 1}`} className="campo" />
          </li>
        ))}
      </ul>
      <button type="submit" disabled={enviando || !elegidos.length} className="boton-principal w-fit">
        {enviando ? "Creando…" : `Crear ${elegidos.length} ${elegidos.length === 1 ? "tarea" : "tareas"}`}
      </button>
      {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
    </form>
  );
}
