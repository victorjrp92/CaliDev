import type { Gasto } from "@/lib/crm/gastos";
import { Vacio } from "../../vacio";
import { ChipsFiltro } from "../chips-filtro";
import { SelectorMes } from "../selector-mes";
import { NuevoGasto } from "./nuevo-gasto";
import { TablaGastos } from "./tabla-gastos";

/** «Gastos del mes»: el selector de mes, el formulario, el filtro fijo/variable y la tabla. `todos` trae el mes completo; el filtro se aplica aquí. */
export function VistaMes({ todos, mes, tipo, escribir, empresas }: { todos: Gasto[]; mes: string; tipo: "fijo" | "variable" | null; escribir: boolean; empresas: { id: number; nombre: string }[] }) {
  const gastos = tipo ? todos.filter((g) => g.tipo === tipo) : todos;
  const href = (t?: string) => `/crm/finanzas/gastos?mes=${mes}${t ? `&tipo=${t}` : ""}`;
  return (
    <>
      <SelectorMes mes={mes} base="/crm/finanzas/gastos" />
      {escribir && <NuevoGasto empresas={empresas} />}
      <ChipsFiltro etiqueta="Filtrar por tipo" opciones={[
        { href: href(), etiqueta: "Todos", activo: !tipo },
        { href: href("fijo"), etiqueta: "Fijos", activo: tipo === "fijo" },
        { href: href("variable"), etiqueta: "Variables", activo: tipo === "variable" },
      ]} />
      {gastos.length ? <TablaGastos gastos={gastos} escribir={escribir} empresas={empresas} /> : <Vacio>No hay gastos {tipo === "fijo" ? "fijos " : tipo === "variable" ? "variables " : ""}registrados en este mes.</Vacio>}
    </>
  );
}
