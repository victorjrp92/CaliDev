import type { Metadata } from "next";
import { PLANTILLAS } from "@/lib/arranque/plantillas";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { ESTADOS_PROYECTO, listarArranques, listarIncidencias, listarProyectos } from "@/lib/crm/proyectos";
import { listarUsuarios } from "@/lib/crm/usuarios";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { ChipsFiltro } from "../finanzas/chips-filtro";
import { Seccion } from "../seccion";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import { FilaArranqueSuelto } from "./fila-arranque-suelto";
import { FilaProyecto } from "./fila-proyecto";
import { NuevoCliente } from "./nuevo-cliente";
import { TEXTO_ESTADO } from "./pill-estado";

export const metadata: Metadata = { title: "Clientes" };

type Props = { searchParams: Promise<{ estado?: string; nuevo?: string }> };

/**
 * Clientes ganados: cada uno es un proyecto con su arranque, su sistema y sus
 * incidencias. Por defecto, los que no están cerrados.
 */
export default async function Clientes({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "proyectos:leer")) return <><BarraSeccion titulo="Clientes" /><Cuerpo><SinPermiso que="los clientes" /></Cuerpo></>;
  const sp = await searchParams;
  const estado = sp.estado === "todos" || (ESTADOS_PROYECTO as readonly string[]).includes(sp.estado ?? "") ? sp.estado! : null;
  const escribir = tiene(a, "proyectos:escribir");
  const [proyectos, abiertas, sueltos, usuarios] = await Promise.all([
    listarProyectos(a, { estado }),
    listarIncidencias(a),
    estado ? Promise.resolve([]) : listarArranques(a, { sueltos: true }),
    escribir ? listarUsuarios() : Promise.resolve([]),
  ]);

  const filtro = (e: string | null) => ({ href: e ? `/crm/clientes?estado=${e}` : "/crm/clientes", activo: estado === e });
  const opciones = [
    { ...filtro(null), etiqueta: "En curso" },
    ...ESTADOS_PROYECTO.map((e) => ({ ...filtro(e), etiqueta: TEXTO_ESTADO[e] })),
    { ...filtro("todos"), etiqueta: "Todos" },
  ];
  const humanos = usuarios.filter((u) => u.tipo === "humano" && u.activo).map((u) => ({ id: u.id, nombre: u.nombre }));
  const plantillas = Object.values(PLANTILLAS).map((p) => ({ id: p.id, nombre: p.producto }));

  return (
    <>
      <BarraSeccion
        titulo="Clientes"
        subtitulo="Nacen al ganar una oportunidad, con su formulario de arranque listo para enviar."
        segmentos={[
          { href: "/crm/clientes", etiqueta: "Clientes", cuenta: proyectos.length, activo: true },
          { href: "/crm/clientes/incidencias", etiqueta: "Incidencias", cuenta: abiertas.length, activo: false },
        ]}
        accion={escribir ? { href: "/crm/clientes?nuevo=1", etiqueta: "Nuevo cliente" } : undefined}
      />
      <Cuerpo>
        {escribir && sp.nuevo === "1" && <NuevoCliente abierto plantillas={plantillas} usuarios={humanos} />}
        <ChipsFiltro etiqueta="Estado del cliente" opciones={opciones} />
        {proyectos.length ? (
          <div className="bloque divide-y divide-[var(--linea)]">{proyectos.map((p) => <FilaProyecto key={p.id} p={p} />)}</div>
        ) : (
          <Vacio>{estado ? "Ningún cliente en este estado." : "Todavía no hay clientes. Aparecen aquí al ganar una oportunidad en Ventas."}</Vacio>
        )}
        {sueltos.length > 0 && (
          <Seccion titulo="Arranques sin cliente" cuenta={sueltos.length}>
            <p className="nota px-1">Formularios creados antes del CRM. Crea su cliente para seguirlos desde aquí.</p>
            <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
              {sueltos.map((s) => <FilaArranqueSuelto key={s.id} a={s} escribir={escribir} />)}
            </ul>
          </Seccion>
        )}
      </Cuerpo>
    </>
  );
}
