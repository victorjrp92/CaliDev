import { type Flujo, puedeEnviarSolo } from "@/lib/crm/flujos";

/** Qué está haciendo el flujo ahora mismo, en una pastilla. */
export function EstadoFlujo({ f }: { f: Pick<Flujo, "activo" | "version" | "aprobado_version" | "info"> }) {
  if (!f.activo) return <span className="pill pill-neutro">Apagado</span>;
  if (!f.info.envia_solo) return <span className="pill pill-info">Deja borradores</span>;
  if (puedeEnviarSolo(f)) return <span className="pill pill-ok">Enviando solo</span>;
  return <span className="pill pill-aviso">Falta aprobar</span>;
}
