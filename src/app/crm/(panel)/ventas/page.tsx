import type { Metadata } from "next";
import { nombresDeProductos } from "@/lib/crm/catalogo";
import { type Etapa, ETAPAS_ABIERTAS, ETAPAS_CERRADAS, NOMBRE_ETAPA } from "@/lib/crm/etapas";
import { paraInputFecha } from "@/lib/crm/formato";
import { listarOportunidades } from "@/lib/crm/oportunidades";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { buscarPersonas, lineaDeTiempo, personaPorId } from "@/lib/crm/personas";
import { type Columna, frias, tableroClientes, tableroVenta } from "@/lib/crm/tablero";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { Seccion } from "../seccion";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import type { DatosLead } from "./ficha-lead";
import { FilaOportunidad } from "./fila-oportunidad";
import { NuevaOportunidad } from "./nueva-oportunidad";
import { PanelCaso } from "./panel-caso";
import { Tablero } from "./tablero";

export const metadata: Metadata = { title: "Ventas" };

type Vista = "venta" | "clientes" | "lista" | "cerradas";
type Props = { searchParams: Promise<{ vista?: string; nueva?: string; persona?: string; frio?: string; caso?: string }> };

const t = (v: string | Date | null) => (v ? new Date(v).getTime() : Number.POSITIVE_INFINITY);
const VISTAS: Vista[] = ["venta", "clientes", "lista", "cerradas"];

/** La dirección de una vista conservando el filtro de frío; `caso` abre el panel lateral. */
function enlace(v: Vista, o: { frio?: boolean; caso?: number; nueva?: boolean } = {}) {
  const q = new URLSearchParams();
  if (v !== "venta") q.set("vista", v);
  if (o.frio) q.set("frio", "1");
  if (o.caso) q.set("caso", String(o.caso));
  if (o.nueva) q.set("nueva", "1");
  const s = q.toString();
  return s ? `/crm/ventas?${s}` : "/crm/ventas";
}

const soloFrias = (cols: Columna[]): Columna[] => cols.map((c) => ({ ...c, tarjetas: c.tarjetas.filter((x) => x.frio !== "al_dia") }));

/**
 * Ventas en dos tableros (6-dic-2026): Venta, por etapa de las llamadas, y
 * Clientes, por etapa después de ganar. Cada columna trae su estrategia y su
 * límite de días; arriba, lo más atrasado. Una tarjeta abre el caso en un
 * panel lateral. Lista ordena por próximo paso; Cerradas, ganadas, perdidas y en pausa.
 */
export default async function Ventas({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "ventas:leer")) return <><BarraSeccion titulo="Ventas" /><Cuerpo><SinPermiso que="las ventas" /></Cuerpo></>;
  const sp = await searchParams;
  const vista: Vista = VISTAS.includes(sp.vista as Vista) ? (sp.vista as Vista) : "venta";
  const frio = sp.frio === "1";
  const caso = Number(sp.caso) || null;
  const ahora = new Date();
  const escribir = tiene(a, "ventas:escribir");
  const verClientes = tiene(a, "proyectos:leer");

  const todas = await listarOportunidades({ limite: 1000 });
  const abiertas = todas.filter((o) => ETAPAS_ABIERTAS.includes(o.etapa));
  const fin = todas.filter((o) => ETAPAS_CERRADAS.includes(o.etapa));
  const venta = tableroVenta(abiertas, ahora);
  const clientes = verClientes && vista === "clientes" ? await tableroClientes(a, ahora) : null;
  const tablero = vista === "clientes" ? clientes : vista === "venta" ? venta : null;
  const tarjetaAbierta = caso && tablero ? tablero.flatMap((c) => c.tarjetas).find((x) => x.id === caso) ?? null : null;
  const oportunidadAbierta = tarjetaAbierta && vista === "venta" ? abiertas.find((o) => o.id === caso) ?? null : null;

  // La ficha del lead (contacto e historial de la persona) solo para quien puede leer contactos.
  const personaLead = oportunidadAbierta?.persona_id && tiene(a, "contactos:leer") ? await personaPorId(oportunidadAbierta.persona_id) : null;
  const hitosLead = personaLead ? await lineaDeTiempo(personaLead.id, 8, a) : [];
  const lead: DatosLead | null = oportunidadAbierta && personaLead ? {
    id: oportunidadAbierta.id, correo: personaLead.correo, whatsapp: personaLead.whatsapp, bajaComercial: !!personaLead.baja_comercial_at,
    proximoPaso: oportunidadAbierta.proximo_paso, proximoPasoAt: oportunidadAbierta.proximo_paso_at, hitos: hitosLead,
  } : null;

  const personaInicial = Number(sp.persona) || null;
  const nueva = sp.nueva === "1" || !!personaInicial;
  const personas = escribir && nueva && tiene(a, "contactos:leer") ? await buscarPersonas(null, 200) : [];
  const productos = escribir && nueva ? await nombresDeProductos() : [];
  const nFrias = tablero ? frias(tablero) : 0;

  return (
    <>
      <BarraSeccion
        titulo={vista === "clientes" ? "Clientes" : "Ventas"}
        subtitulo={tablero ? (
          <span>
            {vista === "clientes" ? `${tablero.reduce((n, c) => n + c.tarjetas.length, 0)} clientes` : `${abiertas.length} en venta`}
            {nFrias > 0 && <> · <span className="font-semibold text-[var(--aviso)]">{nFrias} {nFrias === 1 ? "se está enfriando" : "se están enfriando"}</span></>}
          </span>
        ) : vista === "cerradas" ? "Ganadas, perdidas con su motivo y en pausa" : `${abiertas.length} abiertas, por próximo paso`}
        segmentos={[
          { href: enlace("venta", { frio }), etiqueta: "Venta", cuenta: abiertas.length, activo: vista === "venta" },
          ...(verClientes ? [{ href: enlace("clientes", { frio }), etiqueta: "Clientes", activo: vista === "clientes" }] : []),
          { href: enlace("lista"), etiqueta: "Lista", activo: vista === "lista" },
          { href: enlace("cerradas"), etiqueta: "Cerradas", cuenta: fin.length, activo: vista === "cerradas" },
        ]}
        accion={escribir && vista !== "clientes" ? { href: enlace(vista, { frio, nueva: true }), etiqueta: "Nueva oportunidad" } : undefined}
      />
      <Cuerpo ancho={!!tablero}>
        {escribir && nueva && (
          <NuevaOportunidad personas={personas.map((p) => ({ id: p.id, nombre: p.nombre, empresa: p.empresa }))} productos={productos} personaInicial={personaInicial}
            fechaInicial={paraInputFecha(new Date(ahora.getTime() + 2 * 864e5))} precio={tiene(a, "precio:fijar")} abierta />
        )}

        {tablero ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <a href={enlace(vista, { frio: !frio })} className="boton-chico chip-filtro" aria-current={frio ? "page" : undefined}>Solo los que se enfrían</a>
              <p className="nota">
                {vista === "clientes"
                  ? "Las etapas salen solas del arranque y del uso diario que reporta cada instalación."
                  : "Cada columna trae su estrategia y su límite de días. Arriba, lo más atrasado."}
              </p>
            </div>
            <Tablero columnas={frio ? soloFrias(tablero) : tablero} hrefCaso={(id) => enlace(vista, { frio, caso: id })} abierta={tarjetaAbierta?.id ?? null} />
          </>
        ) : vista === "cerradas" ? (
          <div className="grid gap-6 lg:grid-cols-3">
            {ETAPAS_CERRADAS.map((e) => {
              const ops = fin.filter((o) => o.etapa === e);
              return (
                <Seccion key={e} titulo={NOMBRE_ETAPA[e]} cuenta={ops.length}>
                  {ops.length ? <div className="bloque divide-y divide-[var(--linea)]">{ops.map((o) => <FilaOportunidad key={o.id} o={o} conEtapa={false} ahora={ahora} />)}</div> : <Vacio>Ninguna.</Vacio>}
                </Seccion>
              );
            })}
          </div>
        ) : abiertas.length ? (
          <div className="bloque divide-y divide-[var(--linea)]">
            {[...abiertas].sort((x, y) => t(x.proximo_paso_at) - t(y.proximo_paso_at)).map((o) => <FilaOportunidad key={o.id} o={o} ahora={ahora} />)}
          </div>
        ) : <Vacio>No hay oportunidades abiertas.</Vacio>}
      </Cuerpo>

      {tarjetaAbierta && (
        <PanelCaso t={tarjetaAbierta} cerrar={enlace(vista, { frio })} lead={lead}
          mover={escribir && oportunidadAbierta ? { etapa: oportunidadAbierta.etapa as Etapa, paso: oportunidadAbierta.proximo_paso, fecha: paraInputFecha(oportunidadAbierta.proximo_paso_at), puedeGanar: tiene(a, "oportunidad:ganar") } : null} />
      )}
    </>
  );
}
