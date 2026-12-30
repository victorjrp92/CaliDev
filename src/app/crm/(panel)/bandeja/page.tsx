import type { Metadata } from "next";
import { estadoCanales } from "@/lib/crm/bandeja/acciones";
import { CANALES, listarConversaciones } from "@/lib/crm/bandeja/conversaciones";
import { NOMBRE_CANAL } from "@/lib/crm/bandeja/textos";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { ChipsFiltro } from "../finanzas/chips-filtro";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import { AlDia } from "./al-dia";
import { Canales } from "./canales";
import { filtroDe } from "./filtro";
import { ListaConversaciones } from "./lista-conversaciones";

export const metadata: Metadata = { title: "Bandeja" };

export default async function BandejaPagina({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const a = await actorDePagina();
  if (!tiene(a, "contactos:leer")) return <><BarraSeccion titulo="Bandeja" /><Cuerpo><SinPermiso que="las conversaciones" /></Cuerpo></>;
  const { canal, esperan, enlace } = filtroDe(await searchParams);
  const [delCanal, canales] = await Promise.all([listarConversaciones(a, { canal }), estadoCanales()]);
  const pendientes = delCanal.filter((c) => c.espera_desde);
  const visibles = esperan ? pendientes : delCanal;
  return (
    <>
      <BarraSeccion titulo="Bandeja" subtitulo={tiene(a, "ventas:asignar") ? "WhatsApp, Instagram y correo en un solo lugar" : "Tus conversaciones y las que todavía no tienen dueño"} segmentos={[
        { href: `/crm/bandeja${enlace({ esperan: false })}`, etiqueta: "Todas", activo: !esperan, cuenta: delCanal.length },
        { href: `/crm/bandeja${enlace({ esperan: true })}`, etiqueta: "Esperan respuesta", activo: esperan, cuenta: pendientes.length },
      ]} />
      <Cuerpo>
        <AlDia />
        <ChipsFiltro etiqueta="Canal" opciones={[
          { href: `/crm/bandeja${enlace({ canal: null })}`, etiqueta: "Todos los canales", activo: !canal },
          ...CANALES.map((c) => ({ href: `/crm/bandeja${enlace({ canal: c })}`, etiqueta: NOMBRE_CANAL[c], activo: canal === c })),
        ]} />
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
          {visibles.length
            ? <div className="bloque min-w-0"><ListaConversaciones conversaciones={visibles} ahora={new Date()} filtro={enlace()} /></div>
            : <Vacio>{canal === "whatsapp" && !canales.whatsapp.conectado ? "WhatsApp todavía no está conectado. Cuando lo esté, los mensajes llegan aquí." : esperan ? "Nadie espera respuesta." : "Todavía no hay conversaciones."}</Vacio>}
          <Canales canales={canales} puedeCambiar={tiene(a, "flujos:editar")} />
        </div>
      </Cuerpo>
    </>
  );
}
