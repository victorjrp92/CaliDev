import type { Metadata } from "next";
import { type Comision, ESTADOS_COMISION, listarComisiones, listarReglas } from "@/lib/crm/comisiones";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { avanceDe, listarPremios } from "@/lib/crm/premios";
import { listarUsuarios } from "@/lib/crm/usuarios";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { Seccion } from "../seccion";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import { AvanceVendedores } from "./avance-vendedores";
import { GrupoComisiones } from "./grupo-comisiones";
import { MiAvance } from "./mi-avance";
import { MisVentas } from "./mis-ventas";
import { NuevaRegla } from "./nueva-regla";
import { TablaReglas } from "./tabla-reglas";

export const metadata: Metadata = { title: "Comisiones" };

/** Orden en que se muestran los grupos: lo que hay que pagar primero. */
const ORDEN = ["por_pagar", "pactada", "pagada", "anulada"] as const satisfies readonly (typeof ESTADOS_COMISION)[number][];

/** Dueño y socia ven todas las comisiones y las reglas (y el dueño paga y configura); el vendedor ve sus ventas y sus reglas, solo para leer. */
export default async function ComisionesPagina() {
  const a = await actorDePagina();
  if (!tiene(a, "finanzas:propias")) return <><BarraSeccion titulo="Comisiones" /><Cuerpo><SinPermiso que="las comisiones" /></Cuerpo></>;
  const todas = tiene(a, "finanzas:leer");
  const configurar = tiene(a, "comisiones:configurar");
  const [comisiones, reglas, premios, usuarios] = await Promise.all([
    listarComisiones(a),
    listarReglas(a),
    listarPremios(a),
    todas ? listarUsuarios() : Promise.resolve([a.usuario]),
  ]);
  const vendedores = usuarios.filter((u) => u.rol === "vendedor" && u.activo).map((u) => ({ id: u.id, nombre: u.nombre }));
  const avances = await Promise.all(vendedores.map(async (v) => ({ ...v, avance: await avanceDe(a, v.id) })));
  const por = (estado: Comision["estado"]) => comisiones.filter((c) => c.estado === estado);

  return (
    <>
      <BarraSeccion titulo={todas ? "Comisiones" : "Mis ventas"} subtitulo={comisiones.length ? `${comisiones.length} ${comisiones.length === 1 ? "comisión" : "comisiones"}` : undefined} />
      <Cuerpo>
        {todas ? <AvanceVendedores filas={avances} premios={premios} conAcciones={configurar} /> : avances[0] && <MiAvance avance={avances[0].avance} premios={premios} />}
        {todas ? (
          comisiones.length ? ORDEN.filter((e) => por(e).length).map((e) => <GrupoComisiones key={e} estado={e} filas={por(e)} conAcciones={configurar} />)
            : <Vacio>Todavía no hay comisiones: nacen cuando un vendedor gana una oportunidad.</Vacio>
        ) : <MisVentas comisiones={comisiones} />}
        <Seccion titulo="Reglas" cuenta={reglas.length}>
          <TablaReglas reglas={reglas} />
          {configurar && <NuevaRegla vendedores={vendedores} />}
        </Seccion>
      </Cuerpo>
    </>
  );
}
