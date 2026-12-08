import { fechaHora } from "@/lib/crm/formato";
import type { Mensaje } from "@/lib/crm/mensajes";

/** Un correo del historial: quién, cuándo, asunto y texto tal cual se escribió. Un fallo muestra el error; un entrante se distingue del saliente. */
export function MensajeCorreo({ m }: { m: Mensaje }) {
  const entrante = m.sentido === "entrante";
  return (
    <li className="flex min-w-0 flex-col gap-1.5 px-4 py-3 text-[14px]">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="fuerte break-words">{entrante ? m.de ?? "Cliente" : m.autor ?? m.de ?? "Calidev"}</span>
        <span className={`pill ${entrante ? "pill-info" : "pill-neutro"}`}>{entrante ? "Recibido" : "Enviado"}</span>
        {m.estado === "fallo" && <span className="pill bg-[var(--peligro-fondo)] text-[var(--peligro)]">No salió</span>}
        {m.estado === "enviando" && <span className="pill pill-aviso">Enviando</span>}
        <span className="nota">{fechaHora(m.created_at)}</span>
      </div>
      {m.asunto && <p className="break-words font-medium">{m.asunto}</p>}
      <p className="whitespace-pre-wrap break-words text-[var(--texto-2)]">{m.cuerpo}</p>
      {m.estado === "fallo" && m.error && <p className="break-words text-[13px] text-[var(--peligro)]">{m.error}</p>}
    </li>
  );
}
