import type { Metadata } from "next";
import { diaLargo } from "@/lib/crm/formato";
import { hoy } from "@/lib/crm/hoy";
import { recordarMetasSiToca } from "@/lib/crm/metas";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { listarProspectos } from "@/lib/crm/prospeccion/prospectos";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { MetaSemana } from "./meta-semana";
import { PanelAtencion } from "./panel-atencion";
import { PanelCitas } from "./panel-citas";
import { PanelFinanzas } from "./panel-finanzas";
import { PanelLlamadas } from "./panel-llamadas";
import { PanelVentas } from "./panel-ventas";

export const metadata: Metadata = { title: "Hoy" };

type Props = { searchParams: Promise<{ vista?: string }> };

/** El día: citas, lo que pide atención, la plata y el embudo de la semana. «Mi día» deja solo tus tareas y las sin asignar. */
export default async function Hoy({ searchParams }: Props) {
  const sp = await searchParams;
  const equipo = sp.vista === "equipo";
  const a = await actorDePagina();
  // Antes de leer el día: así el recordatorio de cada meta sale ya en esta carga.
  if (tiene(a, "tareas:leer")) await recordarMetasSiToca(a).catch((e) => console.error("[crm] recordar metas:", e));
  const yo = a.usuario.id;
  const [h, llamadas] = await Promise.all([hoy(a, { mias: !equipo }), tiene(a, "ventas:leer") ? listarProspectos(a, "llamar", { limite: 200 }) : []]);
  const tareas = h.tareas && !equipo ? h.tareas.filter((t) => t.asignada_a === null || t.asignada_a === yo) : h.tareas;
  const quietas = h.tareas_quietas && !equipo ? h.tareas_quietas.filter((t) => t.asignada_a === null || t.asignada_a === yo) : h.tareas_quietas;
  return (
    <>
      <BarraSeccion
        titulo={`Hola, ${a.usuario.nombre.split(" ")[0]}`}
        subtitulo={<span className="capitalize-first">{diaLargo(h.dia)} · hora de Colombia</span>}
        segmentos={[
          { href: "/crm/hoy", etiqueta: "Mi día", activo: !equipo },
          { href: "/crm/hoy?vista=equipo", etiqueta: "Todo el equipo", activo: equipo },
        ]}
      />
      <Cuerpo>
        <div className="flex flex-wrap items-start gap-5">
          <PanelCitas citas={h.citas} sinHora={h.citas_sin_hora} />
          <PanelAtencion h={h} yo={yo} tareas={tareas} quietas={quietas} />
        </div>
        <PanelLlamadas lista={equipo ? llamadas : llamadas.filter((p) => p.asignado_a === yo)} ahora={new Date(h.ahora)} />
        {h.ventas && <PanelVentas v={h.ventas} ahora={new Date(h.ahora)} equipo={equipo} puedeEnviar={tiene(a, "mensajes:enviar")} puedeDescartar={tiene(a, "ventas:escribir")} />}
        {h.finanzas && <PanelFinanzas f={h.finanzas} />}
        {h.embudo && <MetaSemana e={h.embudo} />}
      </Cuerpo>
    </>
  );
}
