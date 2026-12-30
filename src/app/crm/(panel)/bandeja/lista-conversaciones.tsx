import type { Conversacion } from "@/lib/crm/bandeja/conversaciones";
import { FilaConversacion } from "./fila-conversacion";

export function ListaConversaciones({ conversaciones, ahora, filtro, activa }: { conversaciones: Conversacion[]; ahora: Date; filtro?: string; activa?: number }) {
  return (
    <ul className="divide-y divide-[var(--linea)]">
      {conversaciones.map((c) => <li key={c.id} className="min-w-0"><FilaConversacion c={c} ahora={ahora} filtro={filtro} activa={c.id === activa} /></li>)}
    </ul>
  );
}
