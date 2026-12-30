import type { Canal, MensajeBandeja } from "@/lib/crm/bandeja/conversaciones";
import { fechaHora } from "@/lib/crm/formato";
import { AlFinal } from "./al-final";

/** Los mensajes en orden: a la izquierda los suyos, a la derecha los nuestros con quién los escribió y si llegaron. */
export function Burbujas({ mensajes, canal }: { mensajes: MensajeBandeja[]; canal: Canal }) {
  const estado = (m: MensajeBandeja) => (m.suyo || m.fallo || canal !== "whatsapp" ? "" : m.leido ? " · Leído" : m.entregado ? " · Entregado" : " · Enviado");
  return (
    <AlFinal ultimo={mensajes.at(-1)?.id ?? ""}>
      <ol className="flex flex-col gap-3 px-4 py-4 text-[14.5px]">
        {mensajes.map((m) => (
          <li key={m.id} className={`flex max-w-[85%] min-w-0 flex-col gap-1 ${m.suyo ? "items-start self-start" : "items-end self-end"}`}>
            <div className={`min-w-0 max-w-full whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 ${m.suyo ? "rounded-bl-md bg-[var(--relleno)] text-[var(--texto)]" : m.fallo ? "rounded-br-md bg-[var(--peligro-fondo)] text-[var(--peligro)]" : "rounded-br-md bg-[var(--acento)] text-[var(--sobre-acento)]"}`}>
              {m.asunto && <p className="mb-1 font-semibold">{m.asunto}</p>}
              {m.texto || "[adjunto]"}
            </div>
            <p className="nota">{m.suyo ? "" : `${m.autor ?? "Cali Dev"} · `}{fechaHora(m.at)}{estado(m)}</p>
            {m.fallo && <p className="max-w-full break-words text-[13px] text-[var(--peligro)]">No salió: {m.fallo}</p>}
          </li>
        ))}
      </ol>
    </AlFinal>
  );
}
