import { mensajeDe } from "./etapas-guia";

/**
 * Variables de las plantillas de correo, sin base de datos: las usan el envío
 * (mensajes.ts) y la vista previa del navegador, así lo que se ve es lo que sale.
 * {nombre} = nombre de pila, {empresa} (o «tu negocio»), {vendedor} = nombre de pila de quien escribe.
 */
export function rellenar(texto: string, d: { nombre?: string | null; empresa?: string | null; vendedor?: string | null }): string {
  return (mensajeDe(texto, d) ?? texto).replaceAll("{vendedor}", d.vendedor?.trim().split(/\s+/)[0] || "el equipo de Calidev");
}
