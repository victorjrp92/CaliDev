import type { EstadoCanales } from "@/lib/crm/bandeja/acciones";
import { Seccion } from "../seccion";
import { InterruptorCanal } from "./interruptor-canal";

/** Quién contesta en cada canal, y los interruptores para callar al asistente en un canal entero. */
export function Canales({ canales: { whatsapp, instagram }, puedeCambiar }: { canales: EstadoCanales; puedeCambiar: boolean }) {
  return (
    <Seccion titulo="Quién contesta">
      <ul className="bloque divide-y divide-[var(--linea)] text-[14px]">
        <li className="flex flex-col items-start gap-1.5 px-4 py-3">
          <span className="fuerte">WhatsApp</span>
          <span className="text-[var(--texto-2)]">
            {!whatsapp.conectado ? "Todavía no está conectado: no entra ni sale nada." : whatsapp.activo ? "El asistente responde lo básico y pasa a una persona el precio, el cierre y las quejas." : "Asistente apagado: contesta el equipo."}
          </span>
          {whatsapp.conectado && puedeCambiar && <InterruptorCanal canal="whatsapp" activo={whatsapp.activo} />}
        </li>
        <li className="flex flex-col items-start gap-1.5 px-4 py-3">
          <span className="fuerte">Instagram</span>
          <span className="text-[var(--texto-2)]">
            {!instagram.activo ? "Agente apagado: contesta el equipo." : instagram.simulacion ? "El agente está en simulación: decide, pero no envía nada." : "El agente atiende a quien llega por un comentario; el resto lo contesta el equipo."}
          </span>
          {puedeCambiar && <InterruptorCanal canal="instagram" activo={instagram.activo} />}
          {puedeCambiar && <span className="nota">Apagarlo pausa todo el agente de Instagram: comentarios, mensajes y métricas.</span>}
        </li>
        <li className="flex flex-col items-start gap-1.5 px-4 py-3">
          <span className="fuerte">Correo</span>
          <span className="text-[var(--texto-2)]">Lo contesta siempre una persona.</span>
        </li>
      </ul>
    </Seccion>
  );
}
