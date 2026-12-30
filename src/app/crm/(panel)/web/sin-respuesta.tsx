import type { Cifras } from "@/lib/crm/web/cifras";
import { lugar } from "@/lib/crm/web/hallazgos";
import { Vacio } from "../vacio";

/** Lo que la gente toca esperando que haga algo y no hace nada. */
export function SinRespuesta({ malos }: Pick<Cifras, "malos">) {
  if (!malos.length) return <Vacio>Nadie ha tocado algo que no responda.</Vacio>;
  return (
    <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
      {malos.slice(0, 8).map((m) => (
        <li key={`${m.ruta}·${m.seccion}·${m.que}`} className="flex items-baseline justify-between gap-3 px-[18px] py-3">
          <span className="min-w-0">
            <span className="block break-words text-[14px]">{m.que}</span>
            <span className="nota block break-words text-[12.5px]">{lugar(m.ruta, m.seccion)}{m.rabia && " · varias veces seguidas"}</span>
          </span>
          <span className="num shrink-0 text-[14px] font-semibold">{m.visitas}</span>
        </li>
      ))}
    </ul>
  );
}
