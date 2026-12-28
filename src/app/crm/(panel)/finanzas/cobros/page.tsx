import type { Metadata } from "next";
import { listarAcuerdos, revisarAcuerdos } from "@/lib/crm/acuerdos";
import { type Cobro, listarCobros } from "@/lib/crm/cobros";
import { plata } from "@/lib/crm/formato";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { Cuerpo } from "../../cuerpo";
import { SinPermiso } from "../../sin-permiso";
import { Vacio } from "../../vacio";
import { BarraFinanzas } from "../barra-finanzas";
import { ChipsFiltro } from "../chips-filtro";
import { NOMBRE_CONCEPTO } from "../constantes";
import { empresasDeSuscripciones } from "../empresas-de-suscripciones";
import { FilaCobro } from "./fila-cobro";
import { ListaAcuerdos } from "./lista-acuerdos";
import { NuevoAcuerdo } from "./nuevo-acuerdo";
import { NuevoCobro } from "./nuevo-cobro";
import type { ClienteAcuerdo } from "./plan-cuotas";

export const metadata: Metadata = { title: "Cobros · Finanzas" };

type Props = { searchParams: Promise<{ vista?: string; nuevo?: string; acuerdo?: string }> };

const VACIOS = { pendientes: "No hay cobros pendientes.", mora: "Ningún cobro en mora.", pagados: "Todavía no hay cobros pagados." } as const;

/** Las cuotas libres (sin acuerdo que espere firma) agrupadas por cliente: lo que ofrece el formulario de acuerdos. */
function clientesDeAcuerdo(pendientes: Cobro[]): ClienteAcuerdo[] {
  const por = new Map<number, Cobro[]>();
  for (const c of pendientes) if (!c.acuerdo_pendiente_id) por.set(c.empresa_id, [...(por.get(c.empresa_id) ?? []), c]);
  return [...por.values()]
    .map((cs) => {
      const quien = cs.find((c) => c.correo) ?? cs.find((c) => c.persona) ?? cs[0];
      return {
        empresa_id: quien.empresa_id, empresa: quien.empresa, persona: quien.persona, correo: quien.correo,
        cobros: cs.map((c) => ({ id: c.id, descripcion: c.descripcion ?? NOMBRE_CONCEPTO[c.concepto], valor: Number(c.valor), moneda: c.moneda, vence_at: c.vence_at })),
      };
    })
    .sort((x, y) => x.empresa.localeCompare(y.empresa, "es"));
}

/** Lo que los clientes deben (pendientes y en mora), lo que ya pagaron y sus acuerdos de pago. Aquí se registra el pago, se anula o se da más tiempo. */
export default async function CobrosPagina({ searchParams }: Props) {
  const a = await actorDePagina();
  const alta = tiene(a, "cobros:crear");
  if (!tiene(a, "finanzas:leer")) return <><BarraFinanzas activo="cobros" alta={alta} /><Cuerpo><SinPermiso que="los cobros" /></Cuerpo></>;
  const sp = await searchParams;
  const vista = sp.vista === "mora" || sp.vista === "pagados" || sp.vista === "acuerdos" ? sp.vista : "pendientes";
  const escribir = tiene(a, "finanzas:escribir");
  const puedeAcordar = alta && tiene(a, "contratos:escribir");
  await revisarAcuerdos();
  const acuerdos = await listarAcuerdos(a);
  const cuotasDe = new Map(acuerdos.map((x) => [x.id, x.plan.length]));
  const cobros = vista === "acuerdos" ? [] : vista === "pagados"
    ? (await listarCobros(a, { estado: "pagado", limite: 200 })).sort((x, y) => Date.parse(y.pagado_at ?? "") - Date.parse(x.pagado_at ?? ""))
    : vista === "mora" ? await listarCobros(a, { mora: true }) : await listarCobros(a, { estado: "pendiente" });
  const libres = puedeAcordar ? clientesDeAcuerdo(vista === "pendientes" ? cobros : await listarCobros(a, { estado: "pendiente" })) : [];
  const empresas = alta ? await empresasDeSuscripciones(a) : [];
  const conAcciones = escribir && vista !== "pagados";
  const total = cobros.reduce((s, c) => s + c.valor_cop, 0);
  const empresaAcuerdo = /^\d+$/.test(sp.acuerdo ?? "") ? Number(sp.acuerdo) : null;
  const subtitulo = vista === "acuerdos"
    ? (acuerdos.length ? `${acuerdos.length} ${acuerdos.length === 1 ? "acuerdo" : "acuerdos"}` : undefined)
    : cobros.length ? `${cobros.length} ${cobros.length === 1 ? "cobro" : "cobros"} · ${plata(total)}` : undefined;

  return (
    <>
      <BarraFinanzas activo="cobros" alta={alta} subtitulo={subtitulo} />
      <Cuerpo>
        {alta && <NuevoCobro empresas={empresas} abierto={sp.nuevo === "1"} />}
        {puedeAcordar && <NuevoAcuerdo key={empresaAcuerdo ?? "sin"} clientes={libres} empresaId={empresaAcuerdo} abierto={empresaAcuerdo !== null} />}
        <ChipsFiltro etiqueta="Filtrar cobros" opciones={[
          { href: "/crm/finanzas/cobros", etiqueta: "Pendientes", activo: vista === "pendientes" },
          { href: "/crm/finanzas/cobros?vista=mora", etiqueta: "En mora", activo: vista === "mora" },
          { href: "/crm/finanzas/cobros?vista=pagados", etiqueta: "Pagados", activo: vista === "pagados" },
          { href: "/crm/finanzas/cobros?vista=acuerdos", etiqueta: "Acuerdos de pago", activo: vista === "acuerdos" },
        ]} />
        {vista === "acuerdos" ? (
          acuerdos.length ? <ListaAcuerdos acuerdos={acuerdos} /> : <Vacio>Todavía no hay acuerdos de pago.</Vacio>
        ) : cobros.length ? (
          <div className="bloque">
            <div className="overflow-x-auto">
              <table className="tabla">
                <thead>
                  <tr>
                    <th scope="col">Empresa</th>
                    <th scope="col">Concepto</th>
                    <th scope="col" className="der">Valor</th>
                    <th scope="col" className="der">En pesos</th>
                    <th scope="col">Vence</th>
                    <th scope="col">Estado</th>
                    {conAcciones && <th scope="col">Acciones</th>}
                  </tr>
                </thead>
                <tbody>{cobros.map((c) => <FilaCobro key={c.id} c={c} conAcciones={conAcciones} puedeAcordar={puedeAcordar} totalCuotas={c.acuerdo_id ? cuotasDe.get(c.acuerdo_id) : undefined} />)}</tbody>
              </table>
            </div>
          </div>
        ) : <Vacio>{VACIOS[vista]}</Vacio>}
      </Cuerpo>
    </>
  );
}
