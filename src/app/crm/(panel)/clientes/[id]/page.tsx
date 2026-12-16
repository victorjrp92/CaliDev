import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { notFound } from "next/navigation";
import { PLANTILLAS } from "@/lib/arranque/plantillas";
import { listarAuditoria } from "@/lib/crm/auditoria";
import { fecha } from "@/lib/crm/formato";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { listarIncidencias, proyectoPorId, type Proyecto } from "@/lib/crm/proyectos";
import { listarUsuarios } from "@/lib/crm/usuarios";
import { Registro } from "../../auditoria/registro";
import { BarraSeccion } from "../../barra-seccion";
import { Cuerpo } from "../../cuerpo";
import { Seccion } from "../../seccion";
import { SinPermiso } from "../../sin-permiso";
import { FilaIncidencia } from "../fila-incidencia";
import { PillEstado } from "../pill-estado";
import { BloqueArranque } from "./bloque-arranque";
import { EditarCliente } from "./editar-cliente";
import { NuevaIncidencia } from "./nueva-incidencia";

export const metadata: Metadata = { title: "Cliente" };

const enlace = "font-medium text-[var(--acento-texto)] underline-offset-4 hover:underline";

/** La plantilla de arranque que corresponde al producto vendido; ServiNomic si no se sabe. */
function plantillaSugerida(p: Proyecto): string {
  const producto = (p.producto ?? p.nombre).toLowerCase();
  return Object.values(PLANTILLAS).find((t) => producto.includes(t.producto.toLowerCase()))?.id ?? "servinomic";
}

export default async function ClientePagina({ params }: { params: Promise<{ id: string }> }) {
  const a = await actorDePagina();
  if (!tiene(a, "proyectos:leer")) return <><BarraSeccion titulo="Cliente" volver={{ href: "/crm/clientes", etiqueta: "Clientes" }} /><Cuerpo><SinPermiso que="los clientes" /></Cuerpo></>;
  const id = Number((await params).id);
  const p = Number.isInteger(id) && id > 0 ? await proyectoPorId(a, id).catch(() => null) : null;
  if (!p) notFound();
  const [incidencias, usuarios, auditoria] = await Promise.all([
    listarIncidencias(a, { estado: "todas", proyectoId: id }),
    listarUsuarios(),
    tiene(a, "auditoria:leer") ? listarAuditoria({ entidad: "proyecto", id: String(id), limite: 50 }) : Promise.resolve(null),
  ]);
  const escribir = tiene(a, "proyectos:escribir");
  const humanos = usuarios.filter((u) => u.tipo === "humano" && u.activo).map((u) => ({ id: u.id, nombre: u.nombre }));
  const abiertas = incidencias.filter((i) => i.estado === "abierta").length;
  const datos: [string, React.ReactNode][] = [
    ["Empresa", p.empresa ?? "—"],
    ["Contacto", p.persona_id ? <Link href={`/crm/contactos/${p.persona_id}`} className={enlace}>{p.persona}</Link> : "—"],
    ["Oportunidad", p.oportunidad_id ? <Link href={`/crm/ventas/${p.oportunidad_id}`} className={enlace}>Ver venta</Link> : "—"],
    ["Producto", p.producto ?? "—"],
    ["Responsable", p.responsable ?? "—"],
    ["Su sistema", p.instancia_url ? <a href={p.instancia_url} target="_blank" rel="noopener noreferrer" className={enlace}>{p.instancia_url.replace(/^https?:\/\//, "")}</a> : "—"],
    ["Cliente desde", fecha(p.created_at)],
  ];

  return (
    <>
      <BarraSeccion
        volver={{ href: "/crm/clientes", etiqueta: "Clientes" }}
        titulo={<span className="inline-flex flex-wrap items-center gap-3">{p.nombre} <PillEstado estado={p.estado} /></span>}
        subtitulo={abiertas ? `${abiertas} ${abiertas === 1 ? "incidencia abierta" : "incidencias abiertas"}` : undefined}
      />
      <Cuerpo>
        <dl className="bloque grid grid-cols-2 gap-x-6 gap-y-4 px-[18px] py-4 sm:grid-cols-3">
          {datos.map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-0.5"><dt className="nota">{k}</dt><dd className="truncate text-[15px]">{v}</dd></div>
          ))}
        </dl>

        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col gap-8">
            <Seccion titulo="Formulario de arranque">
              <BloqueArranque id={p.id} arranque={p.arranque} escribir={escribir}
                plantillas={Object.values(PLANTILLAS).map((t) => ({ id: t.id, nombre: t.producto }))} sugerida={plantillaSugerida(p)} />
            </Seccion>
            <Seccion titulo="Incidencias, soporte y deploys" cuenta={incidencias.length || null}>
              <div className="flex flex-col gap-3">
                {escribir && <NuevaIncidencia proyectoId={p.id} usuarios={humanos} />}
                {incidencias.length ? (
                  <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
                    {incidencias.map((i) => <FilaIncidencia key={i.id} i={i} escribir={escribir} />)}
                  </ul>
                ) : <p className="nota px-1">Nada registrado todavía.</p>}
              </div>
            </Seccion>
          </div>
          <div className="flex flex-col gap-8">
            {p.notas && (
              <Seccion titulo="Notas">
                <p className="bloque whitespace-pre-wrap px-[18px] py-4 text-[15px]">{p.notas}</p>
              </Seccion>
            )}
            {escribir && (
              <Seccion titulo="Datos">
                <details className="bloque px-4 py-3">
                  <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Editar estado, responsable y notas</summary>
                  <div className="mt-4">
                    <EditarCliente id={p.id} usuarios={humanos} inicial={{
                      nombre: p.nombre, estado: p.estado, responsable_id: p.responsable_id ? String(p.responsable_id) : "",
                      instancia_url: p.instancia_url ?? "", notas: p.notas ?? "",
                    }} />
                  </div>
                </details>
              </Seccion>
            )}
            {auditoria && <Registro filas={auditoria} />}
          </div>
        </div>
      </Cuerpo>
    </>
  );
}
