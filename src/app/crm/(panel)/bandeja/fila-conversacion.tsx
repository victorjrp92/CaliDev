import Link from "@/app/crm/(panel)/enlace";
import type { Conversacion } from "@/lib/crm/bandeja/conversaciones";
import { lapso, NOMBRE_CANAL } from "@/lib/crm/bandeja/textos";

/** Una conversación en la lista: quién, por dónde, lo último que se dijo, quién la atiende y cuánto lleva esperando. */
export function FilaConversacion({ c, ahora, filtro = "", activa = false }: { c: Conversacion; ahora: Date; filtro?: string; activa?: boolean }) {
  return (
    <Link href={`/crm/bandeja/${c.id}${filtro}`} aria-current={activa ? "page" : undefined}
      className={`flex min-w-0 flex-col gap-1 px-4 py-3 text-[14px] hover:bg-[var(--relleno)] ${activa ? "bg-[var(--acento-suave)]" : ""}`}>
      <span className="flex min-w-0 items-center gap-2">
        <span className="fuerte min-w-0 truncate">{c.nombre}</span>
        <span className="pill pill-neutro shrink-0">{NOMBRE_CANAL[c.canal]}</span>
        <span className="nota ml-auto shrink-0">{lapso(c.ultimo_at, ahora)}</span>
      </span>
      <span className="min-w-0 truncate text-[var(--texto-2)]">{c.ultimo_es_suyo ? "" : "Nosotros: "}{c.ultimo_texto || "[adjunto]"}</span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {c.espera_desde && <span className="pill pill-aviso">Espera hace {lapso(c.espera_desde, ahora)}</span>}
        <span className="nota">{c.atiende_agente ? "Contesta el asistente" : c.responsable ? `La lleva ${c.responsable}` : "Sin dueño"}</span>
      </span>
    </Link>
  );
}
