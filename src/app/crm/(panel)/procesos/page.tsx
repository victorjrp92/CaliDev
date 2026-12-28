import type { Metadata } from "next";
import Link from "@/app/crm/(panel)/enlace";
import { type Conteo, mapaProcesos } from "@/lib/crm/mapa";
import { actorDePagina, tiene } from "@/lib/crm/pagina";
import { BarraSeccion } from "../barra-seccion";
import { Cuerpo } from "../cuerpo";
import { SinPermiso } from "../sin-permiso";
import { Contadores } from "./contadores";
import { FilaProceso } from "./fila-proceso";
import { enlaceProceso, segmentosProcesos } from "./segmentos";

export const metadata: Metadata = { title: "Procesos" };

type Props = { searchParams: Promise<{ mias?: string }> };

/** El mapa: cada proceso de Calidev con sus etapas, cuánto hay en cada una y qué está en marcha. */
export default async function Procesos({ searchParams }: Props) {
  const a = await actorDePagina();
  if (!tiene(a, "tareas:leer")) return <><BarraSeccion titulo="Procesos" /><Cuerpo><SinPermiso que="los procesos" /></Cuerpo></>;
  const mias = (await searchParams).mias === "1";
  const filas = await mapaProcesos(a, { soloDe: mias ? a.usuario.id : null });
  const suma = (k: keyof Conteo) => filas.reduce((n, f) => n + f.conteo[k], 0);
  const total: Conteo = { llevamos: suma("llevamos"), avanzaron: suma("avanzaron"), nuevas: suma("nuevas"), quietas: suma("quietas"), terminadas: suma("terminadas") };
  const atrasadas = filas.reduce((n, f) => n + f.atrasadas, 0);
  return (
    <>
      <BarraSeccion
        titulo="Procesos"
        subtitulo={(
          <span>
            {mias ? "Lo que tienes a cargo" : "Todo Calidev"}, en {filas.length} procesos
            {atrasadas > 0 && <> · <span className="font-semibold text-[var(--peligro)]">{atrasadas} {atrasadas === 1 ? "atrasada" : "atrasadas"}</span></>}
          </span>
        )}
        segmentos={segmentosProcesos(null, mias)}
      />
      <Cuerpo amplio>
        <Contadores c={total} />
        <div className="flex flex-wrap items-center gap-3">
          <Link href={enlaceProceso(null, { mias: !mias })} className="boton-chico chip-filtro" aria-current={mias ? "page" : undefined}>Solo lo mío</Link>
          <p className="nota">Cada proceso con sus propias etapas, de izquierda a derecha. Toca uno para abrir su tablero. Los clientes activos no entran en el conteo: ya están entregados.</p>
        </div>
        {filas.map((f) => <FilaProceso key={f.clave} f={f} mias={mias} />)}
      </Cuerpo>
    </>
  );
}
