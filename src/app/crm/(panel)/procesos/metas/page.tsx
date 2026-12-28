import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { mesActual, metasDe, metasDelMes, recordarMetasSiToca } from "@/lib/crm/metas";
import { MES_OK, mesMas } from "@/lib/crm/metas-reglas";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { DIAS_TERMINADO } from "@/lib/crm/procesos";
import { tareasDeTableros } from "@/lib/crm/tareas";
import { listarUsuarios } from "@/lib/crm/usuarios";
import { BarraSeccion } from "../../barra-seccion";
import { Cuerpo } from "../../cuerpo";
import { nombreMes } from "../../finanzas/fechas";
import { Icono } from "../../icono";
import { SinPermiso } from "../../sin-permiso";
import { Vacio } from "../../vacio";
import { segmentosProcesos } from "../segmentos";
import { CopiarMetas } from "./copiar-metas";
import { FormularioMeta } from "./formulario-meta";
import { TarjetaMeta } from "./tarjeta-meta";

export const metadata: Metadata = { title: "Metas del mes" };

type Props = { searchParams: Promise<{ mes?: string; nueva?: string }> };
const enlace = (mes: string, nueva = false) => `/crm/procesos/metas?mes=${mes}${nueva ? "&nueva=1" : ""}`;

/** Las metas de un mes: cuánto va, a qué ritmo hay que ir, qué tareas la empujan y el plan para llegar. */
export default async function Metas({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "tareas:leer")) return <><BarraSeccion titulo="Metas" /><Cuerpo><SinPermiso que="las metas" /></Cuerpo></>;
  const sp = await searchParams;
  const actual = mesActual();
  let mes = sp.mes && MES_OK.test(sp.mes) ? sp.mes : actual;
  // Sin mes elegido y sin metas en el actual, se abre el que viene si ya las tiene.
  if (!sp.mes && !(await metasDe([actual])).length && (await metasDe([mesMas(actual, 1)])).length) mes = mesMas(actual, 1);

  await recordarMetasSiToca(a).catch((e) => console.error("[crm] recordar metas:", e));
  const escribir = tiene(a, "metas:escribir");
  const [metas, previas, tareas, usuarios] = await Promise.all([
    metasDelMes(a, mes), metasDe([mesMas(mes, -1)]), tareasDeTableros({ diasTerminado: DIAS_TERMINADO }), escribir ? listarUsuarios() : [],
  ]);
  const equipo = usuarios.filter((u) => u.activo && u.tipo === "humano").map((u) => ({ id: u.id, nombre: u.nombre }));
  const pasado = mes < actual;
  const sinMeta = tareas.filter((t) => t.estado === "abierta" && !t.meta_id).length;
  const n = (e: string) => metas.filter((m) => m.estado === e).length;
  const resumen = [n("cumplida") && `${n("cumplida")} ${n("cumplida") === 1 ? "cumplida" : "cumplidas"}`, n("al_dia") && `${n("al_dia")} al día`, n("atrasada") && `${n("atrasada")} ${n("atrasada") === 1 ? "atrasada" : "atrasadas"}`].filter(Boolean);

  return (
    <>
      <BarraSeccion
        titulo="Metas del mes"
        subtitulo={`${metas.length} ${metas.length === 1 ? "meta" : "metas"}${resumen.length ? `: ${resumen.join(", ")}` : ""}. La grande: cobrar COP 20 millones al mes en mayo de 2027.`}
        segmentos={segmentosProcesos("metas", false)}
        accion={escribir && !pasado ? { href: enlace(mes, true), etiqueta: "Nueva meta" } : undefined}
      />
      <Cuerpo amplio>
        <div className="flex flex-wrap items-center gap-3">
          <nav aria-label="Mes" className="flex flex-wrap items-center gap-2">
            <Link href={enlace(mesMas(mes, -1))} className="boton-chico" aria-label="Mes anterior"><Icono nombre="atras" tamano={14} grosor={2.2} /></Link>
            <span className="fuerte capitalize-first min-w-[9.5rem] text-center">{nombreMes(mes)}</span>
            <Link href={enlace(mesMas(mes, 1))} className="boton-chico" aria-label="Mes siguiente"><Icono nombre="flecha" tamano={14} grosor={2.2} /></Link>
            {mes !== actual && <Link href={enlace(actual)} className="boton-chico">Este mes</Link>}
          </nav>
          {sinMeta > 0 && <p className="nota">{sinMeta} {sinMeta === 1 ? "tarea abierta no apunta" : "tareas abiertas no apuntan"} a ninguna meta. En cada tablero, el filtro «Sin meta» las muestra.</p>}
        </div>
        {escribir && !pasado && sp.nueva === "1" && (
          <div className="bloque p-4"><FormularioMeta mes={mes} equipo={equipo} yo={a.usuario.id} volver={enlace(mes)} /></div>
        )}
        {metas.length ? (
          <div className="metas">
            {metas.map((m) => <TarjetaMeta key={m.id} m={m} equipo={equipo} escribir={escribir} planear={tiene(a, "tareas:escribir")} pasado={pasado} yo={a.usuario.id} />)}
          </div>
        ) : pasado || !escribir ? <Vacio>No hubo metas este mes.</Vacio> : (
          <div className="panel flex flex-col items-start gap-3 p-5">
            <h2 className="titulo-2">Este mes no tiene metas</h2>
            <p className="nota">Una o dos por proceso, cada una con un número. Puedes cambiar todo después.</p>
            <CopiarMetas mes={mes} previo={previas.length ? { mes: mesMas(mes, -1), nombre: nombreMes(mesMas(mes, -1)) } : null} />
          </div>
        )}
      </Cuerpo>
    </>
  );
}
