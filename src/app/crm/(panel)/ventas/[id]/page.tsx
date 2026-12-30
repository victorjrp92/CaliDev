import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { notFound } from "next/navigation";
import { listarAuditoria } from "@/lib/crm/auditoria";
import { ErrorCrm } from "@/lib/crm/actor";
import { listarContratos } from "@/lib/crm/contratos";
import { listaDe } from "@/lib/crm/descuentos";
import { type Etapa, nombreEtapa } from "@/lib/crm/etapas";
import { cuando, fecha, fechaHora, paraInputFecha, plata } from "@/lib/crm/formato";
import { listarMensajes, listarPlantillas } from "@/lib/crm/mensajes";
import { notasDe } from "@/lib/crm/notas";
import { historialDe, oportunidadPorId } from "@/lib/crm/oportunidades";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { ORIGENES } from "@/lib/crm/listas-venta";
import { lineaDeTiempo, personaPorId } from "@/lib/crm/personas";
import { listarUsuarios } from "@/lib/crm/usuarios";
import { Registro } from "../../auditoria/registro";
import { BarraSeccion } from "../../barra-seccion";
import { EstadoContrato } from "../../contratos/estado-contrato";
import { Correos } from "../../correos/correos";
import { Cuerpo } from "../../cuerpo";
import { EtiquetaEtapa } from "../../etiqueta-etapa";
import { FilaEnlace } from "../../fila-enlace";
import { ListaNotas } from "../../notas/lista-notas";
import { Seccion } from "../../seccion";
import { SinPermiso } from "../../sin-permiso";
import { HistorialLead } from "../historial-lead";
import { Descuento } from "./descuento";
import { EditarOportunidad } from "./editar-oportunidad";
import { MoverEtapa } from "./mover-etapa";
import { ResumirLlamada } from "./resumir-llamada";

export const metadata: Metadata = { title: "Oportunidad" };

export default async function OportunidadPagina({ params }: { params: Promise<{ id: string }> }) {
  const a = await actorDePagina();
  if (!tiene(a, "ventas:leer")) return <><BarraSeccion titulo="Oportunidad" volver={{ href: "/crm/ventas", etiqueta: "Ventas" }} /><Cuerpo><SinPermiso que="las ventas" /></Cuerpo></>;
  const id = Number((await params).id);
  const o = Number.isInteger(id) && id > 0 ? await oportunidadPorId(id) : null;
  if (!o) notFound();
  const verCorreos = tiene(a, "contactos:leer");
  const [historial, notas, auditoria, usuarios, contratos, mensajes, plantillas, persona, hitos] = await Promise.all([
    historialDe(id),
    tiene(a, "notas:leer") ? notasDe("oportunidad", id) : Promise.resolve(null),
    tiene(a, "auditoria:leer") ? listarAuditoria({ entidad: "oportunidad", id: String(id), limite: 100 }) : Promise.resolve(null),
    listarUsuarios(),
    tiene(a, "contratos:leer") ? listarContratos(a, { oportunidadId: id }) : Promise.resolve(null),
    verCorreos ? listarMensajes(a, { oportunidadId: id }) : Promise.resolve(null),
    verCorreos ? listarPlantillas(a, { canal: "correo" }) : Promise.resolve(null),
    verCorreos && o.persona_id ? personaPorId(o.persona_id) : Promise.resolve(null),
    verCorreos && o.persona_id ? lineaDeTiempo(o.persona_id, 100, a) : Promise.resolve(null),
  ]);
  const escribir = tiene(a, "ventas:escribir");
  // Sin precio de lista publicado no hay con qué cotizar: se dice en Productos, aquí no se muestra el formulario.
  const abierta = o.etapa !== "ganado" && o.etapa !== "perdido";
  const lista = abierta && tiene(a, "descuento:aplicar") ? await listaDe(o).catch((e) => { if (e instanceof ErrorCrm) return null; throw e; }) : null;
  const c = cuando(o.proximo_paso_at);
  const datos: [string, React.ReactNode][] = [
    ["Persona", o.persona_id ? <Link href={`/crm/contactos/${o.persona_id}`} className="font-medium text-[var(--acento-texto)] underline-offset-4 hover:underline">{o.persona}</Link> : "—"],
    ["Empresa", o.empresa ?? "—"],
    ["Arranque", plata(o.valor_arranque, o.moneda)],
    ["Mensualidad", o.valor_mensual ? `${plata(o.valor_mensual, o.moneda)}/mes` : "—"],
    ...(o.descuento_pct !== null ? [["Descuento", `${Number(o.descuento_pct)} %`] as [string, React.ReactNode]] : []),
    ...(o.descuento_pct !== null && o.descuento_motivo ? [["Motivo del descuento", o.descuento_motivo] as [string, React.ReactNode]] : []),
    ["Responsable", o.responsable ?? "—"],
    ["Origen", o.origen ? (
      <>{ORIGENES[o.origen]}{o.origen_detalle && <span className="nota ml-1.5">{o.origen_detalle}</span>}</>
    ) : "—"],
  ];

  return (
    <>
      <BarraSeccion
        volver={{ href: "/crm/ventas", etiqueta: "Ventas" }}
        titulo={<span className="inline-flex flex-wrap items-center gap-3">{o.titulo} <EtiquetaEtapa etapa={o.etapa} /></span>}
        subtitulo={o.proximo_paso ? (
          <span><span className={c.vencido ? "font-semibold text-[var(--peligro)]" : "font-semibold text-[var(--texto)]"}>{c.vencido ? "Vencido · " : ""}{c.texto}, {fecha(o.proximo_paso_at)}:</span> {o.proximo_paso}</span>
        ) : o.motivo_perdida ? `Motivo de pérdida: ${o.motivo_perdida}` : undefined}
      />
      <Cuerpo>
      <dl className="bloque grid grid-cols-2 gap-x-6 gap-y-4 px-[18px] py-4 sm:grid-cols-3">
        {datos.map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-col gap-0.5"><dt className="nota">{k}</dt><dd className="cifra min-w-0 truncate text-[15px]">{v}</dd></div>
        ))}
      </dl>
      {o.proximo_paso && o.motivo_perdida && <p className="text-[15px]">Motivo de pérdida: {o.motivo_perdida}</p>}

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex min-w-0 flex-col gap-8">
          {escribir && (
            <Seccion titulo="Etapa y próximo paso">
              <div className="bloque px-[18px] py-4">
                <MoverEtapa id={o.id} etapa={o.etapa as Etapa} paso={o.proximo_paso} fecha={paraInputFecha(o.proximo_paso_at)} puedeGanar={tiene(a, "oportunidad:ganar")} />
              </div>
            </Seccion>
          )}
          {lista && (
            <Seccion titulo="Descuento">
              <Descuento id={o.id} lista={lista.lista} moneda={lista.moneda} pctInicial={o.descuento_pct === null ? null : Number(o.descuento_pct)} />
            </Seccion>
          )}
          {tiene(a, "notas:escribir") && (
            <Seccion titulo="Resumir llamada">
              <div className="bloque px-[18px] py-4">
                <ResumirLlamada id={o.id} />
              </div>
            </Seccion>
          )}
          {contratos && (contratos.length > 0 || tiene(a, "contratos:escribir")) && (
            <Seccion titulo="Contratos" cuenta={contratos.length || null}
              accion={tiene(a, "contratos:escribir") && o.moneda === "COP" ? <Link href={`/crm/contratos/nuevo?oportunidad=${o.id}`} className="boton-chico">Crear contrato</Link> : undefined}>
              {contratos.length ? (
                <div className="bloque flex flex-col divide-y divide-[var(--linea)]">
                  {contratos.map((k) => <FilaEnlace key={k.id} href={`/crm/contratos/${k.id}`} titulo={<span className="inline-flex flex-wrap items-center gap-2">{k.titulo} <EstadoContrato c={k} /></span>} detalle={`Creado ${fecha(k.created_at)}`} />)}
                </div>
              ) : <p className="nota px-1">{o.moneda === "COP" ? "Aún sin contrato. Se llena con la persona, la empresa y el precio de esta oportunidad." : "La plantilla de ServiNomic es en pesos; esta oportunidad está en otra moneda."}</p>}
            </Seccion>
          )}
          {mensajes && plantillas && (
            <div id="correos" className="min-w-0 scroll-mt-4">
              <Seccion titulo="Correos" cuenta={new Set(mensajes.map((m) => m.hilo)).size || null}>
                <Correos mensajes={mensajes} correo={persona?.correo ?? null} oportunidadId={o.id} plantillas={plantillas.filter((x) => !(x.categoria === "comercial" ? persona?.baja_comercial_at : persona?.baja_servicio_at))} vendedor={a.usuario.nombre} puedeEnviar={tiene(a, "mensajes:enviar")}
                  persona={persona ? { id: persona.id, nombre: persona.nombre, empresa: persona.empresa, bajaComercial: !!persona.baja_comercial_at, bajaServicio: !!persona.baja_servicio_at } : null} />
              </Seccion>
            </div>
          )}
          <Seccion titulo="Notas" cuenta={notas?.length}>
            {notas === null ? <SinPermiso que="las notas" /> : <ListaNotas notas={notas} entidad="oportunidad" id={o.id} escribir={tiene(a, "notas:escribir")} />}
          </Seccion>
        </div>
        <div className="flex flex-col gap-8">
          {escribir && (
            <Seccion titulo="Datos">
              <details className="bloque px-4 py-3">
                <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Editar título, responsable, origen{tiene(a, "precio:fijar") ? " y precio" : ""}</summary>
                <div className="mt-4">
                  <EditarOportunidad id={o.id} precio={tiene(a, "precio:fijar")}
                    usuarios={usuarios.filter((u) => u.tipo === "humano" && u.activo).map((u) => ({ id: u.id, nombre: u.nombre }))}
                    inicial={{ titulo: o.titulo, valor_arranque: o.valor_arranque ? String(Number(o.valor_arranque)) : "", valor_mensual: o.valor_mensual ? String(Number(o.valor_mensual)) : "", moneda: o.moneda, responsable_id: o.responsable_id ? String(o.responsable_id) : "", origen: o.origen ?? "" }} />
                </div>
              </details>
            </Seccion>
          )}
          {hitos ? (
            <Seccion titulo="Historial" cuenta={hitos.length}>
              {hitos.length ? <HistorialLead hitos={hitos} /> : <p className="nota px-1">Todavía no ha pasado nada con esta persona.</p>}
            </Seccion>
          ) : (
            <Seccion titulo="Historial de etapas" cuenta={historial.length}>
              <ol className="bloque flex flex-col divide-y divide-[var(--linea)]">
                {historial.map((h, i) => (
                  <li key={i} className="px-4 py-2.5 text-[14px]">
                    <span className="font-medium">{h.de ? `${nombreEtapa(h.de)} → ` : "Nace en "}{nombreEtapa(h.a)}</span>
                    <span className="nota block">{fechaHora(h.at)} · {h.usuario ?? "sistema"}</span>
                  </li>
                ))}
              </ol>
            </Seccion>
          )}
          {auditoria && <Registro filas={auditoria} />}
        </div>
      </div>
      </Cuerpo>
    </>
  );
}
