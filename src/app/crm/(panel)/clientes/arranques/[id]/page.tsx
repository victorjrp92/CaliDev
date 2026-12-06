import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { arranquePorId, respuestasDe } from "@/lib/arranque/datos";
import { respuestasAnteriores } from "@/lib/arranque/anteriores";
import { plantillaDe } from "@/lib/arranque/plantillas";
import { fechaHora } from "@/lib/crm/formato";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { listarProyectos } from "@/lib/crm/proyectos";
import { RespuestasAnteriores } from "@/components/arranque/respuestas-anteriores";
import { BarraSeccion } from "../../../barra-seccion";
import { Cuerpo } from "../../../cuerpo";
import { SinPermiso } from "../../../sin-permiso";
import { SeccionRespuestas } from "./seccion-respuestas";

export const metadata: Metadata = { title: "Respuestas de arranque" };

/** Lo que el cliente respondió en su formulario de arranque, para configurar su sistema con esto a la vista. */
export default async function RespuestasArranque({ params }: { params: Promise<{ id: string }> }) {
  const a = await actorDePagina();
  if (!tiene(a, "proyectos:leer")) return <><BarraSeccion titulo="Respuestas de arranque" volver={{ href: "/crm/clientes", etiqueta: "Clientes" }} /><Cuerpo><SinPermiso que="los arranques" /></Cuerpo></>;
  const id = Number((await params).id);
  const arr = Number.isInteger(id) && id > 0 ? await arranquePorId(id) : null;
  if (!arr) notFound();
  const dueno = (await listarProyectos(a, { estado: "todos" })).find((p) => p.arranque_id === id);
  const r = respuestasDe(arr);
  const { secciones, producto, anteriores } = plantillaDe(arr.plantilla);

  return (
    <>
      <BarraSeccion
        volver={dueno ? { href: `/crm/clientes/${dueno.id}`, etiqueta: dueno.nombre } : { href: "/crm/clientes", etiqueta: "Clientes" }}
        titulo={arr.negocio || arr.cliente}
        subtitulo={`${producto} · ${arr.enviado_at ? `Enviado por el cliente ${fechaHora(arr.enviado_at)}` : "Todavía en curso: esto es lo que lleva guardado"}`}
      />
      <Cuerpo>
        {secciones.map((s) => <SeccionRespuestas key={s.id} s={s} r={r} />)}
        <RespuestasAnteriores anteriores={respuestasAnteriores(r, secciones)} nombres={anteriores} />
      </Cuerpo>
    </>
  );
}
