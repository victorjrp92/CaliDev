import { ErrorCrm } from "@/lib/crm/actor";
import { entero, texto } from "@/lib/crm/http";
import type { DatosMeta } from "@/lib/crm/metas";

function numero(b: Record<string, unknown>, campo: string): number | undefined {
  const v = b[campo];
  if (v === undefined || v === null || v === "") return undefined;
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new ErrorCrm(400, "campo_invalido", `${campo} debe ser un número.`, campo);
  return n;
}

/** Los campos de una meta que vienen en el cuerpo; lo que no viene queda undefined. */
export const camposMeta = (b: Record<string, unknown>): DatosMeta => ({
  mes: texto(b, "mes") ?? undefined,
  proceso: texto(b, "proceso") ?? undefined,
  nombre: texto(b, "nombre", { max: 120 }) ?? undefined,
  medida: texto(b, "medida") ?? undefined,
  unidad: texto(b, "unidad", { max: 40 }),
  objetivo: numero(b, "objetivo"),
  actual: numero(b, "actual"),
  responsableId: entero(b, "responsable_id"),
  recordarCada: numero(b, "recordar_cada"),
});
