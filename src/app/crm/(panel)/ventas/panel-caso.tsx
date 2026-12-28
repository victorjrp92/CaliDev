import Link from "@/app/crm/(panel)/enlace";
import type { Etapa } from "@/lib/crm/etapas";
import type { Tarjeta } from "@/lib/crm/tablero";
import { MoverEtapa } from "./[id]/mover-etapa";
import { CopiarMensaje } from "./copiar-mensaje";
import { type DatosLead, FichaLead } from "./ficha-lead";
import { textoDias } from "./texto-dias";

const FRIO = { al_dia: null, enfriando: { texto: "Se enfría", tono: "alerta" }, vencido: { texto: "Vencido", tono: "peligro" } } as const;

/**
 * El caso abierto desde el tablero, en un panel lateral (abajo en el teléfono):
 * la estrategia de su etapa, el mensaje listo para copiar y, en Venta, moverlo
 * de etapa ahí mismo. En Venta suma la ficha del lead (contacto, próximo paso
 * e historial). La ficha completa queda a un clic.
 */
export function PanelCaso({ t, cerrar, mover, lead }: {
  t: Tarjeta;
  cerrar: string;
  lead?: DatosLead | null;
  mover?: { etapa: Etapa; paso: string | null; fecha: string; puedeGanar: boolean } | null;
}) {
  const f = FRIO[t.frio];
  const datos: [string, string][] = [
    ["En esta etapa", t.cita ? `cita el ${textoDias(t)}` : t.limite ? `${t.dias} ${t.dias === 1 ? "día" : "días"} (límite ${t.limite})` : `${t.dias} ${t.dias === 1 ? "día" : "días"}`],
    ...(t.proximoPaso && !lead ? [["Próximo paso", t.proximoPaso] as [string, string]] : []),
    ...(t.contacto && !lead ? [["Contacto", t.contacto] as [string, string]] : []),
  ];
  return (
    <>
      <Link href={cerrar} scroll={false} className="caso-velo" aria-label="Cerrar el caso" />
      <aside className="caso" aria-label={`Caso de ${t.titulo}`}>
        <div className="caso-cabeza">
          <h2 className="titulo-2">{t.titulo}</h2>
          {t.detalle && <p className="nota">{t.detalle}</p>}
          <div className="flex flex-wrap gap-1.5">
            <span className="chip" data-tono="verde">{t.nombreEtapa}</span>
            {f && <span className="chip" data-tono={f.tono}>{f.texto}</span>}
            {t.etiquetas.map((e) => <span key={e.texto} className="chip" data-tono={e.tono}>{e.texto}</span>)}
          </div>
          <Link href={cerrar} scroll={false} className="caso-cerrar" aria-label="Cerrar">×</Link>
        </div>
        <div className="caso-cuerpo">
          {lead && <FichaLead lead={lead} />}
          <section className="flex flex-col gap-1.5">
            <h3 className="subgrupo !p-0">Estrategia de esta etapa</h3>
            <p className="caja">{t.estrategia}</p>
          </section>
          {t.mensaje && (
            <section className="flex flex-col gap-2">
              <h3 className="subgrupo !p-0">Mensaje sugerido</h3>
              <p className="caja">{t.mensaje}</p>
              <CopiarMensaje texto={t.mensaje} />
            </section>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
            {datos.map(([k, v]) => (
              <div key={k} className="contents"><dt className="nota pt-0.5">{k}</dt><dd className="m-0 [overflow-wrap:anywhere]">{v}</dd></div>
            ))}
          </dl>
          {mover && (
            <section className="flex flex-col gap-2">
              <h3 className="subgrupo !p-0">Mover de etapa</h3>
              <MoverEtapa id={t.id} etapa={mover.etapa} paso={mover.paso} fecha={mover.fecha} puedeGanar={mover.puedeGanar} />
            </section>
          )}
          <Link href={t.href} className="boton-secundario w-fit">Abrir la ficha completa</Link>
        </div>
      </aside>
    </>
  );
}
