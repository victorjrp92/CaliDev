import type { Canal } from "./conversaciones";

/** Textos de la bandeja, sin base de datos: los usan también los componentes de cliente. */
export const NOMBRE_CANAL: Record<Canal, string> = { whatsapp: "WhatsApp", instagram: "Instagram", correo: "Correo" };

/** «1 min», «3 h», «2 d»: lo que va de una hora a la otra, hacia abajo. */
export function lapso(desde: string | Date, hasta: string | Date): string {
  const min = Math.floor((new Date(hasta).getTime() - new Date(desde).getTime()) / 60_000);
  if (min < 60) return `${Math.max(1, min)} min`;
  return min < 48 * 60 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`;
}
