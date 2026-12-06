import { type Etapa, nombreEtapa } from "@/lib/crm/etapas";

const TONO: Partial<Record<Etapa, string>> = { ganado: "verde", perdido: "alerta", llamada2_hecha: "info", propuesta: "info" };

export function EtiquetaEtapa({ etapa }: { etapa: Etapa | string | null }) {
  if (!etapa) return null;
  return <span className="chip" data-tono={TONO[etapa as Etapa]}>{nombreEtapa(etapa)}</span>;
}
