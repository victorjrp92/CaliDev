import type { Metadata } from "next";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { lecciones } from "@/lib/crm/prospeccion/aprendizaje";
import { INTENTOS_LLAMADA, MOTIVOS } from "@/lib/crm/prospeccion/llamadas";
import { CIUDADES } from "@/lib/crm/prospeccion/mapas";
import { esProducto, productoDe, PRODUCTOS } from "@/lib/crm/prospeccion/productos";
import { CON_APROBACION, estadoCorreo } from "@/lib/crm/prospeccion/envio";
import { contarProspectos, esVista, listarBusquedas, listarProspectos, soloAMano, VISTAS } from "@/lib/crm/prospeccion/prospectos";
import { POR_DIA, venceEl } from "@/lib/crm/prospeccion/reparto";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { ChipsFiltro } from "../finanzas/chips-filtro";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import { BuscarAhora } from "./buscar-ahora";
import { EstadoCorreo } from "./estado-correo";
import { FilaBusqueda } from "./fila-busqueda";
import { FilaLlamada } from "./fila-llamada";
import { FilaProspecto } from "./fila-prospecto";
import { LoAprendido } from "./lo-aprendido";
import { NuevaBusqueda } from "./nueva-busqueda";

export const metadata: Metadata = { title: "Prospectos" };

type Props = { searchParams: Promise<{ vista?: string; producto?: string }> };

const VACIOS = {
  llamar: "No hay empresas para llamar. El reparto corre cada hora de los días hábiles y avisa por correo.",
  listo: "No hay correos por enviar. El agente busca cada mañana; también puedes buscar ahora.",
  contactado: "Cuando sale un correo, la empresa espera aquí su respuesta.",
  respondio: "Quien muestre interés, por teléfono o por correo, aparece aquí y en Ventas.",
  descartado: "Todavía no hay empresas descartadas.",
};

const enlace = (vista: string, producto: string | null) => {
  const q = new URLSearchParams({ ...(vista !== "llamar" && { vista }), ...(producto && { producto }) }).toString();
  return `/crm/prospectos${q && `?${q}`}`;
};

/** Empresas que encontró el agente: a quién llamar hoy, a quién escribirle y quién mostró interés. */
export default async function ProspectosPagina({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "ventas:leer")) return <><BarraSeccion titulo="Prospectos" /><Cuerpo><SinPermiso que="los prospectos" /></Cuerpo></>;
  const sp = await searchParams;
  const reparte = tiene(a, "ventas:asignar");
  const busquedas = sp.vista === "busquedas";
  const vista = esVista(sp.vista) ? sp.vista : "llamar";
  const producto = esProducto(sp.producto) ? sp.producto : null;
  const escribir = tiene(a, "ventas:escribir");
  const cuentas = await contarProspectos(a);
  // Los correos por enviar no son de ningún vendedor: solo los ve quien reparte.
  const vistas = Object.entries(VISTAS).filter(([v]) => reparte || v !== "listo");
  const barra = (
    <BarraSeccion
      titulo="Prospectos"
      subtitulo={reparte ? "El agente busca empresas, las califica y las reparte. Las que no contestan o no publican teléfono reciben un correo." : "Las empresas que te tocan. Llama, y marca qué pasó con cada una."}
      segmentos={[
        ...vistas.map(([v, etiqueta]) => ({ href: enlace(v, null), etiqueta, activo: !busquedas && v === vista, cuenta: v === "descartado" ? null : (cuentas[v] ?? 0) })),
        { href: "/crm/prospectos?vista=busquedas", etiqueta: "Qué busca", activo: busquedas },
      ]}
    />
  );

  if (busquedas) {
    const [lista, aprendido] = await Promise.all([listarBusquedas(a), lecciones()]);
    return (
      <>
        {barra}
        <Cuerpo>
          {escribir && <NuevaBusqueda productos={Object.entries(PRODUCTOS).map(([clave, p]) => ({ clave, nombre: p.nombre }))} ciudades={Object.keys(CIUDADES)} />}
          <LoAprendido lecciones={aprendido} />
          <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
            {lista.map((b) => <FilaBusqueda key={b.id} b={b} producto={productoDe(b.producto)?.nombre ?? b.producto} puedeEditar={escribir} />)}
          </ul>
        </Cuerpo>
      </>
    );
  }

  const prospectos = await listarProspectos(a, vista, { producto });
  const correo = reparte && (vista === "listo" || vista === "contactado") ? await estadoCorreo(a) : null;
  const frenos = correo?.conectado && vista === "listo" ? await soloAMano(prospectos.map((p) => p.id)) : null;
  const decide = tiene(a, "aprobaciones:decidir");
  const esperan = reparte && vista === "llamar" ? (cuentas.sin_repartir ?? 0) : 0;
  return (
    <>
      {barra}
      <Cuerpo>
        {correo && <EstadoCorreo e={correo} decide={decide} />}
        <ChipsFiltro etiqueta="Producto" opciones={[
          { href: enlace(vista, null), etiqueta: "Todos", activo: !producto },
          ...Object.entries(PRODUCTOS).map(([clave, p]) => ({ href: enlace(vista, clave), etiqueta: p.nombre, activo: producto === clave })),
        ]} />
        {escribir && reparte && (vista === "listo" || vista === "llamar") && <BuscarAhora />}
        {esperan > 0 && <p className="nota">{esperan === 1 ? "1 empresa calificada espera" : `${esperan} empresas calificadas esperan`} su turno en el reparto: {POR_DIA} nuevas al día por vendedor activo.</p>}
        {prospectos.length ? (
          <ul className="flex flex-col gap-4">
            {prospectos.map((p) => vista === "llamar"
              ? <FilaLlamada key={p.id} p={p} producto={productoDe(p.producto)} vence={p.reasignado === 2 ? null : venceEl(p.plazo_desde!)} esMia={p.asignado_a === a.usuario.id} motivos={MOTIVOS} intentos={INTENTOS_LLAMADA} puedeEscribir={escribir} />
              : <FilaProspecto key={p.id} p={p} firma={`${a.usuario.nombre}\nCali Dev · calidev.dev`} producto={productoDe(p.producto)} puedeEscribir={escribir} automatico={!!correo?.conectado} aMano={frenos?.get(p.id) ?? null} puedeAprobar={decide && (correo?.primeros ?? 0) < CON_APROBACION} />)}
          </ul>
        ) : <Vacio>{VACIOS[vista]}</Vacio>}
      </Cuerpo>
    </>
  );
}
