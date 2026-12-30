import Link from "@/app/crm/(panel)/enlace";
import { diaColombia } from "@/lib/crm/agenda";
import { masDiasHabiles } from "@/lib/crm/festivos";
import { diaLargo, fecha } from "@/lib/crm/formato";
import { armarSegundo, FIRMA } from "@/lib/crm/prospeccion/correo";
import type { Producto } from "@/lib/crm/prospeccion/productos";
import { DIAS_PARA_INSISTIR, type ProspectoEnLista } from "@/lib/crm/prospeccion/prospectos";
import { AccionesProspecto } from "./acciones-prospecto";
import { EncabezadoProspecto } from "./encabezado-prospecto";

const DIA = 86_400_000;

type Props = {
  p: ProspectoEnLista;
  firma: string;
  producto: Producto | null;
  puedeEscribir: boolean;
  /** Hay buzón conectado: los correos por enviar los lleva el sistema. */
  automatico: boolean;
  /** Por qué a esta empresa no le escribirá el sistema. */
  aMano: string | null;
  puedeAprobar: boolean;
};

/** Una empresa: por qué encaja, qué hace y el correo que toca hoy. */
export function FilaProspecto({ p, firma, producto, puedeEscribir, automatico, aMano, puedeAprobar }: Props) {
  const desde = p.contactado_at ? new Date(p.contactado_at).getTime() + DIAS_PARA_INSISTIR * DIA : null;
  // Página de servidor sin caché: la hora de esta petición es la correcta.
  // eslint-disable-next-line react-hooks/purity
  const tocaSegundo = p.estado === "contactado" && p.envio !== "enviado" && !p.insistido_at && desde !== null && desde < Date.now();
  const carta = p.estado === "listo" ? p.cuerpo : tocaSegundo && producto?.segundo ? armarSegundo(producto) : null;
  const loLleva = p.estado === "listo" ? automatico && !aMano : p.envio === "enviado";
  const siguiente = () => {
    if (p.insistido_at) return ` y ${p.envio === "fallo" ? "se intentó " : ""}otra vez el ${fecha(p.insistido_at)}. No toca escribir más.`;
    if (p.estado !== "contactado" || tocaSegundo || desde === null) return ".";
    if (p.envio !== "enviado") return `. El segundo correo toca el ${fecha(new Date(desde).toISOString())}.`;
    if (p.respuesta_at) return ". Ya contestó: el sistema no insiste.";
    return `. Si no contesta, el sistema insiste una sola vez desde el ${diaLargo(masDiasHabiles(diaColombia(null, new Date(p.contactado_at!)).dia, DIAS_PARA_INSISTIR))}.`;
  };

  return (
    <li className="bloque flex min-w-0 flex-col gap-3 px-[18px] py-4">
      <EncabezadoProspecto p={p} producto={producto?.nombre ?? p.producto} />
      {p.resumen && <p className="min-w-0 break-words text-[14px]">{p.resumen}</p>}
      {p.contactado_at && (
        <p className="nota">{p.estado === "listo" ? "Se intentó escribirle" : `Escribió ${p.contactado ?? "alguien del equipo"}`} el {fecha(p.contactado_at)}{siguiente()}</p>
      )}
      {p.respuesta_at && (
        <div className="min-w-0 max-w-[68ch]">
          <p className="fuerte">Contestó el {fecha(p.respuesta_at)}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-[14px] leading-relaxed">{p.respuesta || "Respondió sin escribir nada propio. Mira el buzón."}</p>
        </div>
      )}
      {p.envio === "fallo" && (p.estado === "listo" || p.insistido_at) && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">No salió: {p.envio_error}</p>}
      {p.estado === "listo" && aMano && <p className="nota break-words">{aMano} Escríbele tú o descártala.</p>}
      {p.estado === "descartado" && <p className="nota break-words">{p.motivo}</p>}
      {p.oportunidad_id && <Link href={`/crm/ventas/${p.oportunidad_id}`} className="boton-secundario w-fit">Ver en Ventas</Link>}
      {(p.estado === "listo" || p.estado === "contactado") && (
        <AccionesProspecto id={p.id} estado={p.estado} correo={p.correo ?? ""} telefono={p.telefono} asunto={p.asunto ?? ""} carta={carta} firma={loLleva ? FIRMA : firma} puedeEscribir={puedeEscribir} loLleva={loLleva} aprobado={!!p.aprobado_at} puedeAprobar={puedeAprobar} />
      )}
    </li>
  );
}
