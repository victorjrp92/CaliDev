import type { Metadata } from "next";
import { listarProductos } from "@/lib/crm/catalogo";
import { listarFlujos } from "@/lib/crm/flujos";
import { listarNovedades } from "@/lib/crm/novedades";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { SinPermiso } from "../sin-permiso";
import { Vacio } from "../vacio";
import { FilaNovedad } from "./fila-novedad";
import { NuevaNovedad } from "./nueva-novedad";
import { TarjetaFlujo } from "./tarjeta-flujo";

export const metadata: Metadata = { title: "Flujos" };

type Props = { searchParams: Promise<{ vista?: string }> };

/** Lo que los agentes escriben solos: el texto de cada flujo, su aprobación y las novedades de producto. */
export default async function FlujosPagina({ searchParams }: Props) {
  const a = await actorDePagina();
  const segmentos = (nov: boolean) => [
    { href: "/crm/flujos", etiqueta: "Flujos", activo: !nov },
    { href: "/crm/flujos?vista=novedades", etiqueta: "Novedades", activo: nov },
  ];
  if (!tiene(a, "flujos:editar")) return <><BarraSeccion titulo="Flujos" /><Cuerpo><SinPermiso que="los flujos de los agentes" /></Cuerpo></>;
  const nov = (await searchParams).vista === "novedades";
  const puedeAprobar = tiene(a, "flujos:aprobar");

  if (!nov) {
    const flujos = await listarFlujos(a);
    return (
      <>
        <BarraSeccion titulo="Flujos" subtitulo="Qué escriben los agentes, a quién y cada cuánto." segmentos={segmentos(false)} />
        <Cuerpo>
          <div className="grid gap-5 lg:grid-cols-2">
            {flujos.map((f) => <TarjetaFlujo key={f.tipo} f={f} puedeAprobar={puedeAprobar} />)}
          </div>
        </Cuerpo>
      </>
    );
  }

  const escribir = tiene(a, "novedades:escribir");
  const [novedades, productos] = await Promise.all([
    listarNovedades(a),
    escribir && tiene(a, "finanzas:leer") ? listarProductos(a) : Promise.resolve([]),
  ]);
  return (
    <>
      <BarraSeccion titulo="Flujos" subtitulo="Dos o tres líneas por novedad; Victor aprueba cada una antes de que salga." segmentos={segmentos(true)} />
      <Cuerpo>
        {escribir && <NuevaNovedad productos={productos.map((p) => ({ id: p.id, nombre: p.nombre }))} />}
        {novedades.length ? (
          <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
            {novedades.map((n) => <FilaNovedad key={n.id} n={n} puedeAprobar={puedeAprobar} puedeDescartar={escribir} />)}
          </ul>
        ) : <Vacio>Todavía no hay novedades.</Vacio>}
      </Cuerpo>
    </>
  );
}
