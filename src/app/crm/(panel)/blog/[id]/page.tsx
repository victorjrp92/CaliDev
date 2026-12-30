import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TextoArticulo } from "@/components/blog/texto-articulo";
import { ErrorCrm } from "@/lib/crm/actor";
import { articuloPorId, VISTAS } from "@/lib/crm/blog/articulos";
import { productoBlog } from "@/lib/crm/blog/productos";
import { fecha } from "@/lib/crm/formato";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { BarraSeccion } from "../../barra-seccion";
import { Cuerpo } from "../../cuerpo";
import { SinPermiso } from "../../sin-permiso";
import { AccionesArticulo } from "./acciones-articulo";

export const metadata: Metadata = { title: "Artículo" };

type Props = { params: Promise<{ id: string }> };

/** Un artículo tal como se leerá en la web, con lo que se puede hacer con él. */
export default async function ArticuloPagina({ params }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "ventas:leer")) return <><BarraSeccion titulo="Artículo" /><Cuerpo><SinPermiso que="el blog" /></Cuerpo></>;
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const x = await articuloPorId(a, id).catch((e) => {
    if (e instanceof ErrorCrm && e.estado === 404) notFound();
    throw e;
  });
  return (
    <>
      <BarraSeccion
        titulo={x.titulo ?? x.tema}
        volver={{ href: x.estado === "borrador" ? "/crm/blog" : `/crm/blog?vista=${x.estado}`, etiqueta: VISTAS[x.estado] }}
        subtitulo={`«${x.palabra}», ${x.volumen.toLocaleString("es-CO")} búsquedas al mes · ${productoBlog(x.producto)?.nombre ?? x.producto}${x.publicado_at && x.estado === "publicado" ? ` · publicado el ${fecha(x.publicado_at)}` : ""}`}
      />
      <Cuerpo>
        <AccionesArticulo
          key={`${x.estado}-${x.titulo}`}
          id={x.id}
          estado={x.estado}
          slug={x.slug}
          titulo={x.titulo ?? ""}
          descripcion={x.descripcion ?? ""}
          cuerpo={x.cuerpo ?? ""}
          puedeEscribir={tiene(a, "ventas:escribir")}
          puedePublicar={tiene(a, "flujos:aprobar")}
        >
          {x.cuerpo ? (
            <article className="bloque grid gap-6 p-5 sm:p-7">
              <p className="nota max-w-[68ch] break-words"><span className="fuerte">Así se ve en Google:</span> {x.descripcion}</p>
              <div className="lectura min-w-0"><TextoArticulo texto={x.cuerpo} formato="md" copiar="Copiar" copiado="Copiado" /></div>
            </article>
          ) : (
            <p className="bloque nota p-5">
              {x.estado === "tema" ? "Este tema está en la fila: el agente todavía no lo ha escrito." : "Se descartó antes de escribirse."}
              {x.intentos > 0 && ` Intentos que no pasaron el control: ${x.intentos}.`}
            </p>
          )}
        </AccionesArticulo>
      </Cuerpo>
    </>
  );
}
