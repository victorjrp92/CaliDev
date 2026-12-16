import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { limitesMes } from "@/lib/crm/finanzas";
import { plata } from "@/lib/crm/formato";
import { listarGastos } from "@/lib/crm/gastos";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { ponerAlDia } from "@/lib/crm/recurrentes";
import { Cuerpo } from "../../cuerpo";
import { SinPermiso } from "../../sin-permiso";
import { Vacio } from "../../vacio";
import { BarraFinanzas } from "../barra-finanzas";
import { ChipsFiltro } from "../chips-filtro";
import { empresasDeSuscripciones } from "../empresas-de-suscripciones";
import { mesActual, mesValido } from "../fechas";
import { VistaFijos } from "./vista-fijos";
import { VistaMes } from "./vista-mes";

export const metadata: Metadata = { title: "Gastos · Finanzas" };

type Props = { searchParams: Promise<{ mes?: string | string[]; vista?: string | string[]; tipo?: string | string[] }> };

/** Gastos de Calidev en dos vistas: los del mes (`?mes=AAAA-MM`, `?tipo=`) y los fijos y suscripciones que se apuntan solos (`?vista=fijos`). */
export default async function GastosPagina({ searchParams }: Props) {
  const a = await actorDePagina();
  const alta = tiene(a, "cobros:crear");
  if (!tiene(a, "finanzas:leer")) return <><BarraFinanzas activo="gastos" alta={alta} /><Cuerpo><SinPermiso que="los gastos" /></Cuerpo></>;
  const sp = await searchParams;
  const fijos = sp.vista === "fijos";
  const tipo = sp.tipo === "fijo" || sp.tipo === "variable" ? sp.tipo : null;
  const pedido = typeof sp.mes === "string" && sp.mes ? sp.mes : null;
  const mes = pedido ?? mesActual();
  if (!fijos && !mesValido(mes)) {
    return (
      <>
        <BarraFinanzas activo="gastos" alta={alta} />
        <Cuerpo>
          <Vacio>«{mes}» no es un mes: se escribe AAAA-MM, por ejemplo {mesActual()}. <Link href="/crm/finanzas/gastos" className="font-semibold">Ver el mes actual</Link></Vacio>
        </Cuerpo>
      </>
    );
  }
  await ponerAlDia();
  const escribir = tiene(a, "finanzas:escribir");
  const empresas = escribir ? await empresasDeSuscripciones(a) : [];
  let subtitulo: string | undefined;
  let todos: Awaited<ReturnType<typeof listarGastos>> = [];
  if (!fijos) {
    const l = limitesMes(mes);
    todos = await listarGastos(a, { desde: l.primerDia, hasta: l.ultimoDia });
    // Los omitidos no suman en ningún total.
    const suma = (t: string) => todos.filter((g) => g.estado === "apuntado" && g.tipo === t).reduce((s, g) => s + g.valor_cop, 0);
    const apuntados = todos.filter((g) => g.estado === "apuntado");
    if (apuntados.length) subtitulo = `${apuntados.length} ${apuntados.length === 1 ? "gasto" : "gastos"} · ${plata(suma("fijo") + suma("variable"))} · fijos ${plata(suma("fijo"))} · variables ${plata(suma("variable"))}`;
  }

  return (
    <>
      <BarraFinanzas activo="gastos" alta={alta} subtitulo={subtitulo} />
      <Cuerpo>
        <ChipsFiltro etiqueta="Vista de gastos" opciones={[
          { href: "/crm/finanzas/gastos", etiqueta: "Gastos del mes", activo: !fijos },
          { href: "/crm/finanzas/gastos?vista=fijos", etiqueta: "Fijos y suscripciones", activo: fijos },
        ]} />
        {fijos
          ? <VistaFijos a={a} escribir={escribir} empresas={empresas} />
          : <VistaMes todos={todos} mes={mes} tipo={tipo} escribir={escribir} empresas={empresas} />}
      </Cuerpo>
    </>
  );
}
