import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/app/crm/(panel)/enlace";
import { ErrorCrm } from "@/lib/crm/actor";
import { MAXIMO, quienesAtienden } from "@/lib/crm/bandeja/acciones";
import { conversacion, listarConversaciones } from "@/lib/crm/bandeja/conversaciones";
import { lapso, NOMBRE_CANAL } from "@/lib/crm/bandeja/textos";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { BarraSeccion } from "../../barra-seccion";
import { Cuerpo } from "../../cuerpo";
import { SinPermiso } from "../../sin-permiso";
import { AlDia } from "../al-dia";
import { filtroDe } from "../filtro";
import { ListaConversaciones } from "../lista-conversaciones";
import { AccionesConversacion } from "./acciones-conversacion";
import { Burbujas } from "./burbujas";
import { Responder } from "./responder";

export const metadata: Metadata = { title: "Conversación" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** En escritorio, la lista a la izquierda y la conversación a la derecha; en el teléfono, solo la conversación. */
export default async function ConversacionPagina({ params, searchParams }: Props) {
  const a = await actorDePagina();
  const { canal, esperan, enlace } = filtroDe(await searchParams);
  const volver = { href: `/crm/bandeja${enlace()}`, etiqueta: "Bandeja" };
  if (!tiene(a, "contactos:leer")) return <><BarraSeccion titulo="Conversación" volver={volver} /><Cuerpo><SinPermiso que="las conversaciones" /></Cuerpo></>;
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const c = await conversacion(a, id).catch((e) => { if (e instanceof ErrorCrm && e.estado === 404) notFound(); throw e; });
  const [lista, equipo] = await Promise.all([listarConversaciones(a, { canal, esperan }), quienesAtienden(a)]);
  const ahora = new Date();
  const escribe = tiene(a, "mensajes:enviar");
  return (
    <>
      <BarraSeccion volver={volver} titulo={<span className="break-words">{c.nombre}</span>}
        subtitulo={<>{[NOMBRE_CANAL[c.canal], c.empresa].filter(Boolean).join(" · ")}{c.persona_id && <> · <Link href={`/crm/contactos/${c.persona_id}`} className="text-[var(--acento-texto)] underline-offset-4 hover:underline">Ver ficha</Link></>}</>} />
      <Cuerpo>
        <AlDia />
        <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <nav aria-label="Conversaciones" className="bloque hidden max-h-[calc(100dvh-170px)] min-w-0 overflow-y-auto lg:block">
            <ListaConversaciones conversaciones={lista} ahora={ahora} filtro={enlace()} activa={c.id} />
          </nav>
          <section aria-label={`Conversación con ${c.nombre}`} className="bloque flex min-w-0 flex-col divide-y divide-[var(--linea)]">
            <div className="flex flex-col gap-2 px-4 py-3 text-[14px]">
              <p>
                <span className="fuerte">{c.atiende_agente ? "Contesta el asistente." : c.responsable ? `La lleva ${c.responsable}.` : "Sin dueño."}</span>
                {c.espera_desde && <span className="pill pill-aviso ml-2">Espera hace {lapso(c.espera_desde, ahora)}</span>}
              </p>
              {!c.atiende_agente && c.pausa_motivo && <p className="nota">El asistente está callado aquí: {c.pausa_motivo}</p>}
              {escribe && (
                <AccionesConversacion key={`${c.id}-${c.responsable_id}`} id={c.id} yo={a.usuario.id} responsableId={c.responsable_id} equipo={equipo}
                  atiendeAgente={c.atiende_agente} tieneAgente={c.tiene_agente} espera={!!c.espera_desde} />
              )}
            </div>
            <Burbujas mensajes={c.mensajes} canal={c.canal} />
            {!escribe ? <p className="nota px-4 py-3">Tu usuario puede leer, pero no responder.</p>
              : c.puede_escribir
                ? <Responder key={c.id} id={c.id} canal={NOMBRE_CANAL[c.canal]} maximo={MAXIMO[c.canal]} callaAgente={c.atiende_agente}
                    queda={c.ventana_hasta ? lapso(ahora, c.ventana_hasta) : null} />
                : <p className="bg-[var(--aviso-fondo)] px-4 py-3 text-[14px] text-[var(--texto)]">{c.motivo_no}</p>}
          </section>
        </div>
      </Cuerpo>
    </>
  );
}
