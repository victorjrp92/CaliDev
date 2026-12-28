import Link from "@/app/crm/(panel)/enlace";
import type { FilaMapa } from "@/lib/crm/mapa";
import { procesoDe } from "@/lib/crm/procesos";
import { Icono } from "../icono";
import { enlaceProceso } from "./segmentos";

/** Un proceso en el mapa: su recorrido con la cuenta de cada etapa y, debajo, lo que se está moviendo. */
export function FilaProceso({ f, mias }: { f: FilaMapa; mias: boolean }) {
  const href = procesoDe(f.clave) ? enlaceProceso(f.clave, { mias }) : f.href;
  return (
    <section className="bloque" aria-label={f.nombre}>
      <Link href={href} className="mapa-cabeza">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="titulo-2">{f.nombre}</h2>
          <span className="nota">{f.que}</span>
        </span>
        <span className="flex flex-wrap items-center justify-end gap-1.5">
          <span className="chip">{f.abiertas} {f.abiertas === 1 ? "abierta" : "abiertas"}</span>
          {f.conteo.avanzaron > 0 && <span className="chip" data-tono="info">{f.conteo.avanzaron} {f.conteo.avanzaron === 1 ? "avanzó" : "avanzaron"}</span>}
          {f.conteo.quietas > 0 && <span className="chip" data-tono="alerta">{f.conteo.quietas} {f.conteo.quietas === 1 ? "quieta" : "quietas"}</span>}
          {f.atrasadas > 0 && <span className="chip" data-tono="peligro">{f.atrasadas} {f.atrasadas === 1 ? "atrasada" : "atrasadas"}</span>}
          {!!f.terminadas && <span className="chip" data-tono="verde">{f.terminadas} {f.terminadas === 1 ? "terminada" : "terminadas"}</span>}
        </span>
        <Icono nombre="flecha" tamano={16} grosor={2} />
      </Link>
      <ol className="mapa-etapas" aria-label={`Etapas de ${f.nombre}`}>
        {f.etapas.map((e) => (
          <li key={e.clave} data-lleno={e.n > 0 ? "" : undefined}>
            <span className="numero-grande">{e.n}</span>
            <span className="mapa-nombre">{e.nombre}</span>
            {e.atrasadas > 0 && <span className="mapa-atraso">{e.atrasadas} {e.atrasadas === 1 ? "atrasada" : "atrasadas"}</span>}
          </li>
        ))}
      </ol>
      {f.enMarcha.length > 0 && (
        <div>
          <p className="subgrupo">En marcha</p>
          {f.enMarcha.map((t) => (
            <Link key={t.id} href={t.href} className="fila-enlace">
              <span className="min-w-0 flex-1 truncate">{t.titulo}</span>
              <span className="chip" data-tono={t.atrasada ? "peligro" : undefined}>{t.etapa}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
