import type { Mensaje } from "@/lib/crm/mensajes";
import { MensajeCorreo } from "./mensaje-correo";

/** «Re: » una sola vez, aunque el asunto ya lo traiga. */
export const asuntoRe = (asunto: string | null) => {
  const a = (asunto ?? "").trim();
  return !a ? "" : /^re:/i.test(a) ? a : `Re: ${a}`;
};

/** Un hilo: sus correos en orden, y el botón para responder (si quien mira puede escribir). */
export function HiloCorreos({ mensajes, onResponder }: { mensajes: Mensaje[]; onResponder?: (hilo: string, asunto: string, categoria: Mensaje["categoria"]) => void }) {
  const ultimo = mensajes[mensajes.length - 1];
  const asunto = [...mensajes].reverse().find((m) => m.asunto)?.asunto ?? null;
  return (
    <div className="bloque min-w-0">
      <ol className="flex flex-col divide-y divide-[var(--linea)]">
        {mensajes.map((m) => <MensajeCorreo key={m.id} m={m} />)}
      </ol>
      {onResponder && (
        <div className="border-t border-[var(--linea)] px-4 py-2.5">
          <button type="button" className="boton-chico" onClick={() => onResponder(ultimo.hilo, asuntoRe(asunto), ultimo.categoria)}>Responder</button>
        </div>
      )}
    </div>
  );
}
