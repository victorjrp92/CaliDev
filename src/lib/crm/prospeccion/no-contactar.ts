import { sql } from "@/lib/db";

/** Correos que comparten miles de empresas: ahí se bloquea la dirección, no el dominio. */
const COMPARTIDOS = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|aol|proton|protonmail|gmx|une|etb|epm|emcali)\.[a-z.]+$/;

export function dominioPropio(correo: string | null): string | null {
  const d = correo?.toLowerCase().split("@")[1];
  return d && !COMPARTIDOS.test(d) ? d : null;
}

/** Nunca más: ni a esas direcciones ni a esos dominios, tampoco si otra búsqueda las vuelve a encontrar. */
export async function noContactar(valores: (string | null)[], motivo: string): Promise<void> {
  const lista = [...new Set(valores.flatMap((v) => (v?.trim() ? [v.trim().toLowerCase()] : [])))];
  await sql`INSERT INTO crm_no_contactar (valor, motivo) SELECT v, ${motivo} FROM unnest(${lista}::text[]) v ON CONFLICT DO NOTHING`;
  await descartarBloqueadas();
}

export async function descartarBloqueadas(): Promise<number> {
  const r = await sql`
    UPDATE crm_prospectos p SET estado = 'descartado', motivo = 'Pidió que no la contactemos.', updated_at = NOW() FROM crm_no_contactar n
    WHERE p.estado IN ('nuevo', 'listo') AND n.valor IN (p.dominio, lower(p.correo), split_part(lower(p.correo), '@', 2))`;
  return r.rowCount;
}
