import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { notFound } from "next/navigation";
import { contar, tableroProceso } from "@/lib/crm/mapa";
import { mesActual, metasDe } from "@/lib/crm/metas";
import { mesMas, nombreDelMes } from "@/lib/crm/metas-reglas";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { type Avance, DIAS_TERMINADO, etapaFinal, etapaInicial, procesoDe } from "@/lib/crm/procesos";
import { tareasDeTableros } from "@/lib/crm/tareas";
import { listarUsuarios } from "@/lib/crm/usuarios";
import { BarraSeccion } from "../../barra-seccion";
import { Cuerpo } from "../../cuerpo";
import { SinPermiso } from "../../sin-permiso";
import { Tablero } from "../../ventas/tablero";
import { Contadores } from "../contadores";
import { enlaceProceso, segmentosProcesos } from "../segmentos";
import { NuevaTarea } from "./nueva-tarea";
import { PanelTarea } from "./panel-tarea";

type Props = { params: Promise<{ proceso: string }>; searchParams: Promise<{ mias?: string; ver?: string; meta?: string; tarea?: string; nueva?: string }> };

const VISTAS: Avance[] = ["avanzo", "nueva", "quieta"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: procesoDe((await params).proceso)?.nombre ?? "Procesos" };
}

/** El tablero de un proceso: sus etapas y sus tareas. Una tarjeta se abre en el panel lateral, y ahí se mueve y se edita. */
export default async function TableroProceso({ params, searchParams }: Props) {
  const a = await actorDePagina();
  const p = procesoDe((await params).proceso);
  if (!p) notFound();
  if (!tiene(a, "tareas:leer")) return <><BarraSeccion titulo={p.nombre} /><Cuerpo><SinPermiso que="las tareas" /></Cuerpo></>;
  const sp = await searchParams;
  const mias = sp.mias === "1";
  const escribir = tiene(a, "tareas:escribir");
  const [todas, usuarios, metas] = await Promise.all([
    tareasDeTableros({ area: p.clave, asignadaA: mias ? a.usuario.id : null, diasTerminado: DIAS_TERMINADO }),
    escribir ? listarUsuarios() : [],
    metasDe([mesActual(), mesMas(mesActual(), 1)]),
  ]);
  const equipo = usuarios.filter((u) => u.activo && u.tipo === "humano").map((u) => ({ id: u.id, nombre: u.nombre }));
  // Primero las metas de este proceso: son las que más se eligen.
  const opciones = [...metas].sort((x, y) => Number(y.proceso === p.clave) - Number(x.proceso === p.clave))
    .map((m) => ({ id: m.id, nombre: `${nombreDelMes(m.mes)}: ${m.nombre}` }));
  const filtros = opciones.filter((o) => todas.some((t) => t.meta_id === o.id));
  const meta = sp.meta === "ninguna" || opciones.some((o) => String(o.id) === sp.meta) ? sp.meta! : null;
  const tareas = meta ? todas.filter((t) => (meta === "ninguna" ? !t.meta_id : String(t.meta_id) === meta)) : todas;
  const abierta = todas.find((t) => t.id === Number(sp.tarea)) ?? null;
  const ver = VISTAS.find((v) => v === sp.ver) ?? null;
  const columnas = tableroProceso(p, tareas);
  const visibles = ver ? columnas.map((c) => ({ ...c, tarjetas: c.tarjetas.filter((t) => t.avance === ver) })) : columnas;
  const cerrar = enlaceProceso(p.clave, { mias, ver, meta });

  return (
    <>
      <BarraSeccion
        titulo={p.nombre}
        subtitulo={p.que}
        segmentos={segmentosProcesos(p.clave, mias)}
        accion={escribir ? { href: enlaceProceso(p.clave, { mias, ver, meta, nueva: true }), etiqueta: "Nueva tarea" } : undefined}
      />
      <Cuerpo amplio>
        <Contadores c={contar(columnas, etapaFinal(p))} ver={ver} enlace={(v) => enlaceProceso(p.clave, { mias, ver: v, meta })} />
        {escribir && sp.nueva === "1" && (
          <NuevaTarea area={p.clave} ejemplo={p.ejemplo} yo={a.usuario.id} equipo={equipo} metas={opciones} metaInicial={meta && meta !== "ninguna" ? meta : ""} volver={cerrar}
            etapas={p.etapas.filter((e) => e.clave !== etapaFinal(p)).map(({ clave, nombre }) => ({ clave, nombre }))} />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Link href={enlaceProceso(p.clave, { mias: !mias, ver, meta })} className="boton-chico chip-filtro" aria-current={mias ? "page" : undefined}>Solo lo mío</Link>
          {[{ id: "ninguna", nombre: "Sin meta" }, ...filtros].map((o) => {
            const activo = meta === String(o.id);
            return (
              <Link key={o.id} href={enlaceProceso(p.clave, { mias, ver, meta: activo ? null : String(o.id) })} className="boton-chico chip-filtro capitalize-first" aria-current={activo ? "page" : undefined}>{o.nombre}</Link>
            );
          })}
          <p className="nota">Abre una tarjeta para moverla de etapa. Arriba, lo más atrasado.</p>
        </div>
        <Tablero amplio columnas={visibles} hrefCaso={(id) => enlaceProceso(p.clave, { mias, ver, meta, tarea: id })} abierta={abierta?.id ?? null} />
      </Cuerpo>
      {abierta && (
        <PanelTarea key={abierta.id} t={abierta} etapa={abierta.etapa ?? etapaInicial(p)} etapas={p.etapas} equipo={equipo} metas={opciones} escribir={escribir} cerrar={cerrar} />
      )}
    </>
  );
}
