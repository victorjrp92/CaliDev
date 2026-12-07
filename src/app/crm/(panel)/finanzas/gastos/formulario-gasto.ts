import type { Gasto } from "@/lib/crm/gastos";
import type { TipoGasto } from "@/lib/crm/categorias-finanzas";
import { numeroDe } from "../constantes";

/** Lo que se escribe en el formulario de un gasto (nuevo o editado): todo texto, como lo entrega el navegador. */
export type FormGasto = { proveedor: string; concepto: string; tipo: TipoGasto; categoria: string; valor: string; moneda: string; metodo: string; empresa: string; fecha: string; notas: string };

export const GASTO_VACIO: FormGasto = { proveedor: "", concepto: "", tipo: "variable", categoria: "", valor: "", moneda: "COP", metodo: "", empresa: "", fecha: "", notas: "" };

export const formDeGasto = (g: Gasto): FormGasto => ({
  proveedor: g.proveedor, concepto: g.concepto, tipo: g.tipo, categoria: g.categoria ?? "", valor: String(Number(g.valor)), moneda: g.moneda,
  metodo: g.metodo ?? "", empresa: g.empresa_id ? String(g.empresa_id) : "", fecha: g.fecha, notas: g.notas ?? "",
});

/**
 * El cuerpo para la API, o el mensaje de lo que falta. Al crear, lo vacío no se manda;
 * al editar se manda todo para que un campo borrado también se borre.
 */
export function cuerpoDeGasto(f: FormGasto, editando: boolean): { cuerpo: Record<string, unknown> } | { error: string } {
  const valor = numeroDe(f.valor);
  if (!valor) return { error: "El valor es un número mayor que cero, sin puntos de miles (250000)." };
  if (!f.categoria.trim()) return { error: "Escribe o elige una categoría." };
  const cuerpo: Record<string, unknown> = { proveedor: f.proveedor.trim(), concepto: f.concepto.trim(), valor, moneda: f.moneda, tipo: f.tipo, categoria: f.categoria.trim() };
  if (editando) {
    cuerpo.metodo = f.metodo;
    cuerpo.notas = f.notas.trim();
    cuerpo.empresa_id = f.empresa ? Number(f.empresa) : null;
    if (f.fecha) cuerpo.fecha = f.fecha;
  } else {
    if (f.metodo) cuerpo.metodo = f.metodo;
    if (f.notas.trim()) cuerpo.notas = f.notas.trim();
    if (f.empresa) cuerpo.empresa_id = Number(f.empresa);
    if (f.fecha) cuerpo.fecha = f.fecha;
  }
  return { cuerpo };
}
