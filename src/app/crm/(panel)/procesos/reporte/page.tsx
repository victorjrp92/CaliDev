import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { fechaHora } from "@/lib/crm/formato";
import { mesActual, metasDe } from "@/lib/crm/metas";
import { MES_OK, mesMas } from "@/lib/crm/metas-reglas";
import { MESES_MAX, reporteMetas } from "@/lib/crm/metas-reporte";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { BarraSeccion } from "../../barra-seccion";
import { Cuerpo } from "../../cuerpo";
import { nombreMes } from "../../finanzas/fechas";
import { SinPermiso } from "../../sin-permiso";
import { Vacio } from "../../vacio";
import { segmentosProcesos } from "../segmentos";
import { Imprimir } from "./imprimir";
import { MesDelReporte } from "./mes-del-reporte";

export const metadata: Metadata = { title: "Reporte de metas" };

type Props = { searchParams: Promise<{ desde?: string; hasta?: string }> };
const enlace = (desde: string, hasta: string) => `/crm/procesos/reporte?desde=${desde}&hasta=${hasta}`;

/** Cumplimiento de las metas mes a mes: qué se logró, qué no y qué faltó. Se imprime o se guarda en PDF tal cual. */
export default async function ReporteDeMetas({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "tareas:leer")) return <><BarraSeccion titulo="Reporte de metas" /><Cuerpo><SinPermiso que="las metas" /></Cuerpo></>;
  const sp = await searchParams;
  const actual = mesActual();
  let hasta = sp.hasta && MES_OK.test(sp.hasta) ? sp.hasta : actual;
  let desde = sp.desde && MES_OK.test(sp.desde) ? sp.desde : mesMas(hasta, -2);
  if (desde > hasta) [desde, hasta] = [hasta, desde];
  const recortado = mesMas(hasta, 1 - MESES_MAX) > desde;
  if (recortado) desde = mesMas(hasta, 1 - MESES_MAX);

  const [r, sigue] = await Promise.all([reporteMetas(a, desde, hasta), metasDe([mesMas(actual, 1)])]);
  const conMetas = r.meses.filter((m) => m.metas.length || m.quitadas.length);
  const no = r.total.cerradas - r.total.cumplidas;
  const rangos = [
    { nombre: "Este mes", desde: actual, hasta: actual },
    { nombre: "Mes pasado", desde: mesMas(actual, -1), hasta: mesMas(actual, -1) },
    { nombre: "Últimos 3 meses", desde: mesMas(actual, -2), hasta: actual },
    { nombre: "Últimos 6 meses", desde: mesMas(actual, -5), hasta: actual },
    ...(sigue.length ? [{ nombre: "Plan del mes que viene", desde: mesMas(actual, 1), hasta: mesMas(actual, 1) }] : []),
  ];

  return (
    <>
      <BarraSeccion titulo="Reporte de metas" subtitulo={<span className="capitalize-first">{desde === hasta ? nombreMes(desde) : `${nombreMes(desde)} a ${nombreMes(hasta)}`}</span>} segmentos={segmentosProcesos("reporte", false)} />
      <Cuerpo>
        <div className="no-imprimir flex flex-wrap items-center gap-2">
          {rangos.map((x) => <Link key={x.nombre} href={enlace(x.desde, x.hasta)} className="boton-chico chip-filtro" aria-current={x.desde === desde && x.hasta === hasta ? "page" : undefined}>{x.nombre}</Link>)}
        </div>
        <div className="no-imprimir flex flex-wrap items-end gap-3">
          <form action="/crm/procesos/reporte" className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1"><span className="nota">Desde</span><input type="month" name="desde" required defaultValue={desde} key={`d${desde}`} className="campo" /></label>
            <label className="flex flex-col gap-1"><span className="nota">Hasta</span><input type="month" name="hasta" required defaultValue={hasta} key={`h${hasta}`} className="campo" /></label>
            <button type="submit" className="boton-secundario">Ver</button>
          </form>
          <span className="ml-auto flex flex-wrap gap-2">
            <a href={`/api/crm/v1/metas/reporte?desde=${desde}&hasta=${hasta}&formato=csv`} className="boton-secundario">Descargar para Excel</a>
            <Imprimir />
          </span>
        </div>
        {recortado && <p className="nota">El reporte cubre hasta {MESES_MAX} meses: se muestran los últimos.</p>}

        {conMetas.length ? (
          <>
            <section className="panel flex flex-col gap-4 p-5" aria-label="Resumen">
              {r.total.porcentaje === null ? (
                <p className="m-0">Ninguno de estos meses ha cerrado. Aquí se ve lo planeado y cómo va.</p>
              ) : (
                <>
                  <p className="m-0"><span className="numero-grande">{r.total.cumplidas} de {r.total.cerradas}</span> <span className="nota text-[14px]">metas cumplidas en los meses cerrados ({r.total.porcentaje} %). {no === 0 ? "No faltó ninguna." : `${no} no se ${no === 1 ? "cumplió" : "cumplieron"}.`}</span></p>
                  <dl className="reporte-procesos">
                    {r.procesos.map((p) => (
                      <div key={p.clave}>
                        <dt>{p.nombre}</dt>
                        <dd><span className="riel" aria-hidden="true"><span style={{ width: `${(p.cumplidas / p.cerradas) * 100}%` }} /></span></dd>
                        <dd className="num">{p.cumplidas} de {p.cerradas}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </section>
            {[...conMetas].reverse().map((m) => <MesDelReporte key={m.mes} m={m} />)}
            <p className="nota">Generado el {fechaHora(new Date())}, hora de Colombia, por {a.usuario.nombre}.</p>
          </>
        ) : <Vacio>No hay metas en estos meses. Planéalas en Metas y vuelve aquí para ver si se cumplieron.</Vacio>}
      </Cuerpo>
    </>
  );
}
