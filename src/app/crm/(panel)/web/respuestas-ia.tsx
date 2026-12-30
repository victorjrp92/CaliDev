import type { PreguntaIA } from "@/lib/crm/web/hallazgos";
import { MOTORES, type Motor } from "@/lib/crm/web/ia";
import { Vacio } from "../vacio";

/** Si las IA nos nombran cuando un cliente les pregunta, y a quién nombran en nuestro lugar. */
export function RespuestasIA({ filas }: { filas: PreguntaIA[] }) {
  if (!filas.length) return <Vacio>Todavía no les hemos preguntado. Se hace con el informe del lunes.</Vacio>;
  const motores = Object.keys(MOTORES) as Motor[];
  return (
    <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
      {[...new Set(filas.map((f) => f.pregunta))].map((pregunta) => {
        const deEsta = filas.filter((f) => f.pregunta === pregunta);
        const citados = [...new Set(deEsta.flatMap((f) => f.citados))].slice(0, 4);
        return (
          <li key={pregunta} className="flex flex-col gap-1.5 px-[18px] py-3">
            <span className="break-words text-[14px]">{pregunta}</span>
            <span className="flex flex-wrap gap-1.5">
              {motores.map((m) => {
                const r = deEsta.find((f) => f.motor === m);
                return <span key={m} className={`pill ${r?.aparece ? "pill-ok" : "pill-neutro"}`}>{MOTORES[m]}: {r ? (r.aparece ? "nos nombra" : "no nos nombra") : "sin respuesta"}</span>;
              })}
            </span>
            {citados.length > 0 && <span className="nota break-words text-[12.5px]">Se apoyan en {citados.join(", ")}</span>}
          </li>
        );
      })}
    </ul>
  );
}
