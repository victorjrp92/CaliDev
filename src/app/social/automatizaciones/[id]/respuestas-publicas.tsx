"use client";

import { Campo } from "./campo";

const MAX = 8;

/**
 * Las respuestas públicas al comentario con la palabra clave. Rotan por
 * turnos; si no hay ninguna, la respuesta la redacta la IA.
 */
export function RespuestasPublicas({ xs, onCambio }: { xs: string[]; onCambio: (xs: string[]) => void }) {
  const filas = xs.length ? xs : [""];
  const set = (i: number, v: string) => onCambio(filas.map((x, j) => (j === i ? v : x)));
  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-[#E3E6E0] p-3.5">
      <p className="mb-1 text-[11px] font-bold tracking-wide text-[var(--verde)]">RESPUESTA PÚBLICA AL COMENTARIO</p>
      <p className="mb-2 text-xs text-[#55635C]">Rotan en orden: dos seguidas nunca son iguales. Si las dejas vacías, la escribe la IA.</p>
      <div className="flex flex-col gap-2">
        {filas.map((x, i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="flex-1"><Campo etiqueta={`Variante ${i + 1}`} valor={x} onCambio={(v) => set(i, v)} max={290} /></div>
            {filas.length > 1 && (
              <button type="button" onClick={() => onCambio(filas.filter((_, j) => j !== i))} aria-label={`Quitar variante ${i + 1}`}
                className="mt-5 min-h-9 cursor-pointer rounded-lg border border-[#D5DAD2] px-2.5 text-xs">Quitar</button>
            )}
          </div>
        ))}
      </div>
      {filas.length < MAX && (
        <button type="button" onClick={() => onCambio([...filas, ""])} className="mt-2 min-h-9 cursor-pointer rounded-lg border border-[#D5DAD2] px-3 text-xs font-semibold">
          + Agregar variante
        </button>
      )}
    </div>
  );
}
