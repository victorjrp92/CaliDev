import type { EstadoProyecto } from "@/lib/crm/proyectos";

const TONO: Record<EstadoProyecto, string> = { arranque: "pill-info", activo: "pill-ok", pausado: "pill-aviso", cerrado: "pill-neutro" };
export const TEXTO_ESTADO: Record<EstadoProyecto, string> = { arranque: "En arranque", activo: "Activo", pausado: "Pausado", cerrado: "Cerrado" };

/** En qué va el cliente: arranque (configurando), activo (usando el sistema), pausado o cerrado. */
export function PillEstado({ estado }: { estado: EstadoProyecto }) {
  return <span className={`pill ${TONO[estado]}`}>{TEXTO_ESTADO[estado]}</span>;
}
