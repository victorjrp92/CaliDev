import type { Ingreso } from "@/lib/crm/ingresos";
import { numeroDe } from "../constantes";

/** Lo que se escribe en el formulario de un ingreso (nuevo o editado): todo texto. */
export type FormIngreso = { fuente: string; concepto: string; categoria: string; valor: string; moneda: string; fecha: string; metodo: string; empresa: string; notas: string };

export const INGRESO_VACIO: FormIngreso = { fuente: "", concepto: "", categoria: "", valor: "", moneda: "COP", fecha: "", metodo: "", empresa: "", notas: "" };

export const formDeIngreso = (i: Ingreso): FormIngreso => ({
  fuente: i.fuente, concepto: i.concepto, categoria: i.categoria, valor: String(Number(i.valor)), moneda: i.moneda, fecha: i.fecha,
  metodo: i.metodo ?? "", empresa: i.empresa_id ? String(i.empresa_id) : "", notas: i.notas ?? "",
});

/** El cuerpo para la API, o el mensaje de lo que falta. Al editar se manda todo para que un campo borrado también se borre. */
export function cuerpoDeIngreso(f: FormIngreso, editando: boolean): { cuerpo: Record<string, unknown> } | { error: string } {
  const valor = numeroDe(f.valor);
  if (!valor) return { error: "El valor es un número mayor que cero, sin puntos de miles (250000)." };
  if (!f.categoria.trim()) return { error: "Escribe o elige una categoría." };
  const cuerpo: Record<string, unknown> = { fuente: f.fuente.trim(), concepto: f.concepto.trim(), categoria: f.categoria.trim(), valor, moneda: f.moneda };
  if (f.fecha) cuerpo.fecha = f.fecha;
  if (editando) {
    cuerpo.metodo = f.metodo;
    cuerpo.notas = f.notas.trim();
    cuerpo.empresa_id = f.empresa ? Number(f.empresa) : null;
  } else {
    if (f.metodo) cuerpo.metodo = f.metodo;
    if (f.notas.trim()) cuerpo.notas = f.notas.trim();
    if (f.empresa) cuerpo.empresa_id = Number(f.empresa);
  }
  return { cuerpo };
}
