import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { resumen } from "@/lib/crm/finanzas";
import { plata } from "@/lib/crm/formato";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { ponerAlDia } from "@/lib/crm/recurrentes";
import { Cuerpo } from "../cuerpo";
import { Seccion } from "../seccion";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import { BarraFinanzas } from "./barra-finanzas";
import { CifraResumen } from "./cifra-resumen";
import { fechaDia, mesActual, mesValido } from "./fechas";
import { MetaIngreso } from "./meta-ingreso";
import { SelectorMes } from "./selector-mes";
import { TablaMargen } from "./tabla-margen";
import { TablaPartidas } from "./tabla-partidas";

export const metadata: Metadata = { title: "Finanzas" };

type Props = { searchParams: Promise<{ mes?: string | string[] }> };

/** El mes en cifras: MRR, ingreso contra la meta, por cobrar, mora, gastos, costos fijos, categorías, renovaciones y el margen de cada cliente. */
export default async function FinanzasResumen({ searchParams }: Props) {
  const a = await actorDePagina();
  const alta = tiene(a, "cobros:crear");
  if (!tiene(a, "finanzas:leer")) return <><BarraFinanzas activo="resumen" alta={alta} /><Cuerpo><SinPermiso que="las finanzas" /></Cuerpo></>;
  const sp = await searchParams;
  const pedido = typeof sp.mes === "string" && sp.mes ? sp.mes : null;
  const mes = pedido ?? mesActual();
  if (!mesValido(mes)) {
    return (
      <>
        <BarraFinanzas activo="resumen" alta={alta} />
        <Cuerpo>
          <Vacio>«{mes}» no es un mes: se escribe AAAA-MM, por ejemplo {mesActual()}. <Link href="/crm/finanzas" className="font-semibold">Ver el mes actual</Link></Vacio>
        </Cuerpo>
      </>
    );
  }
  await ponerAlDia();
  const r = await resumen(a, { mes });
  const eur = r.ingreso_mes_eur > 0 ? ` · ${plata(r.ingreso_mes_eur, "EUR")}` : "";
  const cobertura = r.cobertura_fijos === null ? null : Math.round(r.cobertura_fijos * 100);

  return (
    <>
      <BarraFinanzas activo="resumen" alta={alta} />
      <Cuerpo>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SelectorMes mes={mes} base="/crm/finanzas" />
          <a href={`/api/crm/v1/finanzas/exportar?mes=${mes}`} className="boton-secundario">Exportar CSV</a>
        </div>

        {!r.mrr_completo && (
          <p role="status" className="panel !bg-[var(--aviso-fondo)] px-4 py-3 text-[13.5px] text-[var(--aviso)]">
            Falta la tasa de cambio de hoy: el MRR solo suma las suscripciones en pesos, así que está incompleto.
          </p>
        )}

        <div className="flex flex-wrap gap-4">
          <CifraResumen titulo="MRR (ingreso mensual recurrente)" valor={plata(r.mrr_cop)} nota={`${r.suscripciones_activas} ${r.suscripciones_activas === 1 ? "suscripción activa" : "suscripciones activas"}`} />
          <CifraResumen titulo="Ingreso del mes" valor={plata(r.ingreso_mes_cop)} nota={`${r.cobros_pagados_mes} ${r.cobros_pagados_mes === 1 ? "cobro" : "cobros"} · ${r.otros_ingresos_mes} ${r.otros_ingresos_mes === 1 ? "otro ingreso" : "otros ingresos"}${eur}`} />
          <CifraResumen titulo="Por cobrar" valor={plata(r.por_cobrar_cop)} nota={<Link href="/crm/finanzas/cobros" className="font-semibold">Ver pendientes</Link>} />
          <CifraResumen titulo="En mora" valor={plata(r.mora.total_cop)} alerta={r.mora.cobros > 0}
            nota={<>{r.mora.cobros} {r.mora.cobros === 1 ? "cobro vencido" : "cobros vencidos"} · <Link href="/crm/finanzas/cobros?vista=mora" className="font-semibold">Ver en mora</Link></>} />
          <CifraResumen titulo="Gastos del mes" valor={plata(r.gastos_mes_cop)} nota={<>fijos {plata(r.gastos_fijos_mes_cop)} · variables {plata(r.gastos_variables_mes_cop)} · <Link href={`/crm/finanzas/gastos?mes=${mes}`} className="font-semibold">Ver gastos</Link></>} />
          <CifraResumen titulo="Fijos al mes" valor={plata(r.costo_fijo.total_cop)} alerta={r.cobertura_fijos !== null && r.cobertura_fijos < 1}
            nota={cobertura === null
              ? <>Sin fijos registrados · <Link href="/crm/finanzas/gastos?vista=fijos" className="font-semibold">Registrar fijos</Link></>
              : <>El ingreso cubre {cobertura} %{!r.costo_fijo.completo && " · falta la tasa de hoy"} · <Link href="/crm/finanzas/gastos?vista=fijos" className="font-semibold">Ver fijos</Link></>} />
          <CifraResumen titulo="Resultado del mes" valor={plata(r.resultado_mes_cop)} alerta={r.resultado_mes_cop < 0} nota="Ingreso menos gastos" />
        </div>

        <section className="panel px-[18px] py-4" aria-label="Meta de ingreso">
          <MetaIngreso ingreso={r.ingreso_mes_cop} meta={r.meta.ingreso_mes_cop} avance={r.meta.avance} mesesRestantes={r.meta.meses_restantes} mesMeta={r.meta.mes} />
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <Seccion titulo="Ingresos por categoría" cuenta={r.ingresos_por_categoria.length}>
            <TablaPartidas partidas={r.ingresos_por_categoria} color="var(--acento)" vacio="Sin ingresos este mes." />
          </Seccion>
          <Seccion titulo="Gastos por categoría" cuenta={r.gastos_por_categoria.length}>
            <TablaPartidas partidas={r.gastos_por_categoria} color="var(--aviso)" conTipo vacio="Sin gastos este mes." />
          </Seccion>
        </div>

        <Seccion titulo="Renovaciones en los próximos 30 días" cuenta={r.proximas_renovaciones.length}>
          {r.proximas_renovaciones.length ? (
            <div className="bloque">
              <div className="overflow-x-auto">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th scope="col">Fecha</th>
                      <th scope="col">Proveedor</th>
                      <th scope="col">Concepto</th>
                      <th scope="col" className="der">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.proximas_renovaciones.map((x) => (
                      <tr key={x.id}>
                        <td className="num">{fechaDia(x.fecha)}</td>
                        <td className="fuerte">{x.proveedor}</td>
                        <td>{x.concepto}</td>
                        <td className="der num fuerte">{plata(x.valor, x.moneda)}{x.frecuencia === "anual" ? " al año" : " al mes"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : <Vacio>Nada se renueva en 30 días.</Vacio>}
        </Seccion>

        <Seccion titulo="Margen por cliente" cuenta={r.margen.length}>
          <TablaMargen filas={r.margen} />
        </Seccion>
      </Cuerpo>
    </>
  );
}
