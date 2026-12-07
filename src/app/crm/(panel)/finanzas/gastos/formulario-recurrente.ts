import type { ClaseRecurrente, Frecuencia } from "@/lib/crm/categorias-finanzas";
import type { Recurrente } from "@/lib/crm/recurrentes";
import { numeroDe } from "../constantes";

/** Lo que se escribe en el formulario de un fijo o suscripción: todo texto. `inicio` es «AAAA-MM» (input month). */
export type FormRecurrente = {
  clase: ClaseRecurrente; proveedor: string; concepto: string; categoria: string; valor: string; moneda: string; frecuencia: Frecuencia;
  dia: string; mes: string; inicio: string; fin: string; metodo: string; empresa: string; notas: string;
};

export const recurrenteVacio = (mes: string): FormRecurrente => ({
  clase: "suscripcion", proveedor: "", concepto: "", categoria: "", valor: "", moneda: "COP", frecuencia: "mensual",
  dia: "1", mes: String(Number(mes.slice(5, 7))), inicio: mes, fin: "", metodo: "", empresa: "", notas: "",
});

export const formDeRecurrente = (r: Recurrente): FormRecurrente => ({
  clase: r.clase, proveedor: r.proveedor, concepto: r.concepto, categoria: r.categoria, valor: String(Number(r.valor)), moneda: r.moneda,
  frecuencia: r.frecuencia, dia: String(r.dia), mes: String(r.mes ?? Number(r.inicio.slice(5, 7))), inicio: r.inicio.slice(0, 7), fin: r.fin ?? "",
  metodo: r.metodo ?? "", empresa: r.empresa_id ? String(r.empresa_id) : "", notas: r.notas ?? "",
});

/**
 * El cuerpo para la API, o lo que falta. Al editar, el inicio solo se manda si cambió el mes
 * (el input guarda «AAAA-MM» y mandarlo igual correría el día de inicio al 1).
 */
export function cuerpoDeRecurrente(f: FormRecurrente, previo?: FormRecurrente): { cuerpo: Record<string, unknown> } | { error: string } {
  const valor = numeroDe(f.valor);
  if (!valor) return { error: "El valor es un número mayor que cero, sin puntos de miles (250000)." };
  if (!f.categoria.trim()) return { error: "Escribe o elige una categoría." };
  const dia = Number(f.dia);
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) return { error: "El día del cargo va del 1 al 31." };
  const cuerpo: Record<string, unknown> = {
    clase: f.clase, proveedor: f.proveedor.trim(), concepto: f.concepto.trim(), categoria: f.categoria.trim(), valor, moneda: f.moneda,
    frecuencia: f.frecuencia, dia, metodo: f.metodo, empresa_id: f.empresa ? Number(f.empresa) : null, notas: f.notas.trim(), fin: f.fin || null,
  };
  if (f.frecuencia === "anual") cuerpo.mes = Number(f.mes);
  if (f.inicio && f.inicio !== previo?.inicio) cuerpo.inicio = `${f.inicio}-01`;
  return { cuerpo };
}
