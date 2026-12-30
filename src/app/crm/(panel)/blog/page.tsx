import type { Metadata } from "next";
import { contarArticulos, esVista, listarArticulos, VISTAS } from "@/lib/crm/blog/articulos";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import { EscribirAhora } from "./escribir-ahora";
import { FilaArticulo } from "./fila-articulo";

export const metadata: Metadata = { title: "Blog" };

type Props = { searchParams: Promise<{ vista?: string }> };

const VACIOS = {
  borrador: "No hay artículos por revisar. El agente escribe los lunes y los jueves; también puedes pedirle uno ahora.",
  publicado: "Los artículos que publiques desde aquí aparecen en esta lista y en calidev.dev/es/blog.",
  tema: "No hay temas esperando. El agente los busca cuando le toca escribir.",
  descartado: "Todavía no hay nada descartado.",
};

/** Lo que escribe el agente del blog: qué revisar hoy, qué está publicado y qué sigue. */
export default async function BlogPagina({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "ventas:leer")) return <><BarraSeccion titulo="Blog" /><Cuerpo><SinPermiso que="el blog" /></Cuerpo></>;
  const pedida = (await searchParams).vista;
  const vista = esVista(pedida) ? pedida : "borrador";
  const [cuentas, articulos] = [await contarArticulos(a), await listarArticulos(a, vista)];
  return (
    <>
      <BarraSeccion
        titulo="Blog"
        subtitulo="El agente mira qué buscan en Google tus clientes y escribe un artículo para cada búsqueda. Tú decides cuál se publica."
        segmentos={Object.entries(VISTAS).map(([v, etiqueta]) => ({ href: v === "borrador" ? "/crm/blog" : `/crm/blog?vista=${v}`, etiqueta, activo: v === vista, cuenta: v === "descartado" ? null : (cuentas[v] ?? 0) }))}
      />
      <Cuerpo>
        {vista === "borrador" && tiene(a, "ventas:escribir") && <EscribirAhora />}
        {articulos.length ? (
          <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
            {articulos.map((x) => <FilaArticulo key={x.id} a={x} />)}
          </ul>
        ) : <Vacio>{VACIOS[vista]}</Vacio>}
      </Cuerpo>
    </>
  );
}
