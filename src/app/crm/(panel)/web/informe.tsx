import Link from "@/app/crm/(panel)/enlace";
import type { Informe } from "@/lib/crm/agentes/web";
import { diaLargo } from "@/lib/crm/formato";
import { MINIMO_VISITAS } from "@/lib/crm/web/hallazgos";
import { Seccion } from "../seccion";
import { Vacio } from "../vacio";

/** Lo que el agente encontró en la última semana completa. Las mejoras que propone se deciden en Aprobaciones. */
export function InformeSemanal({ informe }: { informe: Informe | null }) {
  if (!informe) {
    return (
      <Seccion titulo="Informe de la semana">
        <Vacio>Todavía no hay informe. Sale los lunes a las 6 a. m. de Colombia, con lo que pasó la semana anterior.</Vacio>
      </Seccion>
    );
  }
  // `semana` es el lunes en que salió: mide los siete días anteriores.
  const dia = (n: number) => diaLargo(new Date(Date.parse(informe.semana) + n * 86_400_000).toISOString().slice(0, 10));
  return (
    <Seccion titulo="Informe de la semana" accion={<Link href="/crm/aprobaciones" className="text-[13.5px] text-[var(--acento)]">Ver las mejoras propuestas</Link>}>
      <div className="panel flex flex-col gap-3 px-[18px] py-4">
        <p className="nota text-[13px]">Del {dia(-7)} al {dia(-1)}: <span className="num">{informe.visitas}</span> visitas; la anterior, <span className="num">{informe.antes}</span>.</p>
        {informe.alcanza ? (
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-[14.5px] leading-relaxed">
            {informe.hallazgos.map((h) => <li key={h} className="break-words">{h}</li>)}
          </ol>
        ) : (
          <p className="text-[14.5px] leading-relaxed">Con menos de {MINIMO_VISITAS} visitas no saca conclusiones: una sola persona cambiaría el resultado.</p>
        )}
        {informe.avisos.map((a) => <p key={a} className="nota break-words text-[12.5px]">{a}</p>)}
      </div>
    </Seccion>
  );
}
