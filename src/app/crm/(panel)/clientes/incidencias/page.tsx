import type { Metadata } from "next";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { listarIncidencias, listarProyectos } from "@/lib/crm/proyectos";
import { BarraSeccion } from "../../barra-seccion";
import { Cuerpo } from "../../cuerpo";
import { ChipsFiltro } from "../../finanzas/chips-filtro";
import { SinPermiso } from "../../sin-permiso";
import { Vacio } from "../../vacio";
import { FilaIncidencia } from "../fila-incidencia";

export const metadata: Metadata = { title: "Incidencias · Clientes" };

type Props = { searchParams: Promise<{ estado?: string }> };

/** Lo que falta resolver en todos los clientes; con `?estado=todas`, también lo resuelto y los deploys. */
export default async function Incidencias({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "proyectos:leer")) return <><BarraSeccion titulo="Incidencias" /><Cuerpo><SinPermiso que="las incidencias" /></Cuerpo></>;
  const todas = (await searchParams).estado === "todas";
  const [lista, abiertas, proyectos] = await Promise.all([
    listarIncidencias(a, { estado: todas ? "todas" : null }),
    todas ? listarIncidencias(a) : Promise.resolve(null),
    listarProyectos(a),
  ]);
  const escribir = tiene(a, "proyectos:escribir");

  return (
    <>
      <BarraSeccion
        titulo="Incidencias"
        subtitulo="Se abren desde la ficha de cada cliente."
        segmentos={[
          { href: "/crm/clientes", etiqueta: "Clientes", cuenta: proyectos.length, activo: false },
          { href: "/crm/clientes/incidencias", etiqueta: "Incidencias", cuenta: (abiertas ?? lista).length, activo: true },
        ]}
      />
      <Cuerpo>
        <ChipsFiltro etiqueta="Qué incidencias ver" opciones={[
          { href: "/crm/clientes/incidencias", etiqueta: "Abiertas", activo: !todas },
          { href: "/crm/clientes/incidencias?estado=todas", etiqueta: "Todas, con deploys", activo: todas },
        ]} />
        {lista.length ? (
          <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
            {lista.map((i) => <FilaIncidencia key={i.id} i={i} conCliente escribir={escribir} />)}
          </ul>
        ) : (
          <Vacio>{todas ? "Todavía no se ha registrado nada." : "Nada abierto. Todos los clientes al día."}</Vacio>
        )}
      </Cuerpo>
    </>
  );
}
