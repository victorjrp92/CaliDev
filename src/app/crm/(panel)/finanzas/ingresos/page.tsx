import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { limitesMes, resumen } from "@/lib/crm/finanzas";
import { plata } from "@/lib/crm/formato";
import { listarIngresos } from "@/lib/crm/ingresos";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { Cuerpo } from "../../cuerpo";
import { Seccion } from "../../seccion";
import { SinPermiso } from "../../sin-permiso";
import { Vacio } from "../../vacio";
import { BarraFinanzas } from "../barra-finanzas";
import { CifraResumen } from "../cifra-resumen";
import { empresasDeSuscripciones } from "../empresas-de-suscripciones";
import { mesActual, mesValido } from "../fechas";
import { SelectorMes } from "../selector-mes";
import { FilaIngreso } from "./fila-ingreso";
import { NuevoIngreso } from "./nuevo-ingreso";

export const metadata: Metadata = { title: "Ingresos · Finanzas" };

type Props = { searchParams: Promise<{ mes?: string | string[] }> };

/** Lo que entró en un mes (`?mes=AAAA-MM`): los cobros a clientes y los otros ingresos que se registran aquí. */
export default async function IngresosPagina({ searchParams }: Props) {
  const a = await actorDePagina();
  const alta = tiene(a, "cobros:crear");
  if (!tiene(a, "finanzas:leer")) return <><BarraFinanzas activo="ingresos" alta={alta} /><Cuerpo><SinPermiso que="los ingresos" /></Cuerpo></>;
  const sp = await searchParams;
  const pedido = typeof sp.mes === "string" && sp.mes ? sp.mes : null;
  const mes = pedido ?? mesActual();
  if (!mesValido(mes)) {
    return (
      <>
        <BarraFinanzas activo="ingresos" alta={alta} />
        <Cuerpo>
          <Vacio>«{mes}» no es un mes: se escribe AAAA-MM, por ejemplo {mesActual()}. <Link href="/crm/finanzas/ingresos" className="font-semibold">Ver el mes actual</Link></Vacio>
        </Cuerpo>
      </>
    );
  }
  const escribir = tiene(a, "finanzas:escribir");
  const l = limitesMes(mes);
  const [r, ingresos, empresas] = await Promise.all([
    resumen(a, { mes }),
    listarIngresos(a, { desde: l.primerDia, hasta: l.ultimoDia }),
    escribir ? empresasDeSuscripciones(a) : Promise.resolve([]),
  ]);

  return (
    <>
      <BarraFinanzas activo="ingresos" alta={alta} subtitulo={ingresos.length ? `${ingresos.length} ${ingresos.length === 1 ? "otro ingreso" : "otros ingresos"} · ${plata(r.ingreso_otros_cop)}` : undefined} />
      <Cuerpo>
        <SelectorMes mes={mes} base="/crm/finanzas/ingresos" />
        <div className="flex flex-wrap gap-4">
          <CifraResumen titulo="Ingreso del mes" valor={plata(r.ingreso_mes_cop)} nota="Cobros a clientes más otros ingresos" />
          <CifraResumen titulo="Cobros a clientes" valor={plata(r.ingreso_cobros_cop)} nota={<Link href="/crm/finanzas/cobros?vista=pagados" className="font-semibold">Ver en Cobros</Link>} />
          <CifraResumen titulo="Otros ingresos" valor={plata(r.ingreso_otros_cop)} nota={`${r.otros_ingresos_mes} ${r.otros_ingresos_mes === 1 ? "registrado" : "registrados"}`} />
        </div>
        {escribir && <NuevoIngreso empresas={empresas} />}
        <Seccion titulo="Otros ingresos" cuenta={ingresos.length}>
          {ingresos.length ? (
            <div className="bloque">
              <div className="overflow-x-auto">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th scope="col">Fecha</th>
                      <th scope="col">De quién</th>
                      <th scope="col">Concepto</th>
                      <th scope="col">Categoría</th>
                      <th scope="col">Medio</th>
                      <th scope="col" className="der">Valor</th>
                      <th scope="col" className="der">En pesos</th>
                      {escribir && <th scope="col"><span className="oculto">Acciones</span></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {ingresos.map((i) => <FilaIngreso key={i.id} i={i} escribir={escribir} empresas={empresas} />)}
                  </tbody>
                </table>
              </div>
            </div>
          ) : <Vacio>No hay otros ingresos este mes. Los cobros a clientes están en Cobros.</Vacio>}
        </Seccion>
      </Cuerpo>
    </>
  );
}
