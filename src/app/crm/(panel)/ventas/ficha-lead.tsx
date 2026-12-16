import Link from "@/app/crm/(panel)/enlace";
import { cuando, fechaHora } from "@/lib/crm/formato";
import type { Hito } from "@/lib/crm/personas";
import { HistorialLead } from "./historial-lead";

export type DatosLead = {
  id: number;
  correo: string | null;
  whatsapp: string | null;
  bajaComercial: boolean;
  proximoPaso: string | null;
  proximoPasoAt: string | null;
  hitos: Hito[];
};

const enlaceClase = "font-medium text-[var(--acento-texto)] underline-offset-4 hover:underline [overflow-wrap:anywhere]";

/** La ficha del lead dentro del panel del tablero: cómo tocarlo, qué sigue y qué ha pasado. */
export function FichaLead({ lead }: { lead: DatosLead }) {
  const digitos = lead.whatsapp?.replace(/\D/g, "") ?? "";
  const vencido = !!lead.proximoPasoAt && cuando(lead.proximoPasoAt).vencido;
  return (
    <>
      {(lead.correo || digitos || lead.bajaComercial) && (
        <section className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-w-0 flex-col gap-1 text-[14px]">
            {lead.correo && <a href={`mailto:${lead.correo}`} className={enlaceClase}>{lead.correo}</a>}
            {digitos && <a href={`https://wa.me/${digitos}`} target="_blank" rel="noreferrer" className={enlaceClase}>WhatsApp {lead.whatsapp}</a>}
          </div>
          {lead.bajaComercial && <div className="flex flex-wrap gap-1.5"><span className="chip" data-tono="alerta">No recibe correos comerciales</span></div>}
        </section>
      )}
      {lead.proximoPaso && (
        <section className="flex min-w-0 flex-col gap-1.5">
          <h3 className="subgrupo !p-0">Próximo paso</h3>
          <p className="m-0 break-words text-[14px] [overflow-wrap:anywhere]">{lead.proximoPaso}</p>
          <p className="nota m-0">
            {fechaHora(lead.proximoPasoAt)}
            {vencido && <> · <span className="font-semibold text-[var(--peligro)]">Venció</span></>}
          </p>
        </section>
      )}
      <section className="flex min-w-0 flex-col gap-1.5">
        <h3 className="subgrupo !p-0">Historial</h3>
        {lead.hitos.length ? <HistorialLead hitos={lead.hitos} largo={120} /> : <p className="nota">Todavía no ha pasado nada con esta persona.</p>}
        {lead.correo && <Link href={`/crm/ventas/${lead.id}#correos`} className="boton-secundario w-fit">Escribir correo</Link>}
      </section>
    </>
  );
}
