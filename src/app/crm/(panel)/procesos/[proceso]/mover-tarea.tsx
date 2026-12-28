"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Las etapas del proceso en orden: un toque pasa la tarea a esa etapa. La siguiente va resaltada. */
export function MoverTarea({ id, etapa, etapas }: { id: number; etapa: string; etapas: { clave: string; nombre: string }[] }) {
  const { enviando, error, correr } = useAccion();
  const i = etapas.findIndex((e) => e.clave === etapa);
  return (
    <section className="flex flex-col gap-2">
      <h3 className="subgrupo !p-0">Pasar a</h3>
      <div className="flex flex-wrap gap-2">
        {etapas.map((e, j) => (
          <button key={e.clave} type="button" disabled={enviando || j === i} aria-current={j === i ? "step" : undefined}
            onClick={() => correr(() => llamar("PATCH", `/tareas/${id}`, { accion: "mover", etapa: e.clave }))}
            className="boton-chico" data-tono={j === i + 1 ? "si" : undefined}>
            {e.nombre}{j === i && <span className="oculto"> (etapa actual)</span>}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </section>
  );
}
