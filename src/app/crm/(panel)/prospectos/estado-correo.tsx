import { fechaHora } from "@/lib/crm/formato";
import { CON_APROBACION, type EstadoCorreo as Estado } from "@/lib/crm/prospeccion/envio";
import { PausarCorreo } from "./pausar-correo";

/** Si el correo sale solo, si está detenido y por qué. */
export function EstadoCorreo({ e, decide }: { e: Estado; decide: boolean }) {
  const [tono, titulo] = !e.conectado ? ["pill-neutro", "Sin buzón"] : e.pausado_at ? ["pill-aviso", "En pausa"] : ["pill-ok", "Activo"];
  return (
    <section className="bloque flex min-w-0 flex-col gap-2 px-[18px] py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="titulo-2">Correo automático</h2>
        <span className={`pill ${tono}`}>{titulo}</span>
        {e.conectado && decide && <PausarCorreo pausado={!!e.pausado_at} />}
      </div>
      {!e.conectado ? (
        <p className="nota max-w-[68ch]">Todavía no hay un buzón conectado, así que no sale ninguno solo. Mientras tanto, cada correo se envía a mano desde tu buzón.</p>
      ) : (
        <>
          {e.pausado_at && <p className="max-w-[68ch] break-words text-[14px]">{e.pausa_motivo} No sale ninguno hasta que alguien lo reanude.</p>}
          <p className="nota max-w-[68ch]">
            Hoy: {e.hoy} de {e.tope}.{" "}
            {e.primeros < CON_APROBACION ? `Los primeros ${CON_APROBACION} esperan tu aprobación; van ${e.primeros} enviados.` : `Van ${e.primeros} empresas. Los correos nuevos ya salen sin aprobación.`}
            {e.ultima_at && ` Última revisión: ${fechaHora(e.ultima_at)}.`}
          </p>
          {e.sin_empresa > 0 && <p className="nota max-w-[68ch]">{e.sin_empresa === 1 ? "Llegó 1 correo" : `Llegaron ${e.sin_empresa} correos`} esta semana de direcciones que no son de ninguna empresa de la lista. Míralos en el buzón.</p>}
          {e.ultimo_error && <p role="alert" className="max-w-[68ch] break-words text-[13px] text-[var(--peligro)]">{e.ultimo_error}</p>}
        </>
      )}
    </section>
  );
}
