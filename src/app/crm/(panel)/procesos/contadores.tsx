import Link from "@/app/crm/(panel)/enlace";
import type { Conteo } from "@/lib/crm/mapa";
import { type Avance, DIAS_QUIETA, DIAS_TERMINADO } from "@/lib/crm/procesos";

/** Cuánto llevamos, cuánto avanzó y cuánto está quieto. Con `enlace`, cada caja filtra el tablero. */
export function Contadores({ c, ver = null, enlace }: { c: Conteo; ver?: Avance | null; enlace?: (v: Avance | null) => string }) {
  const cajas: { n: number; nombre: string; que: string; tono?: string; filtro?: Avance | null }[] = [
    { n: c.llevamos, nombre: "En total llevamos", que: "Abiertas ahora", filtro: null },
    { n: c.avanzaron, nombre: "Avanzaron", que: `Cambiaron de etapa en los últimos ${DIAS_QUIETA} días`, tono: "info", filtro: "avanzo" },
    { n: c.quietas, nombre: "Quietas", que: `${DIAS_QUIETA} días o más sin moverse`, tono: "alerta", filtro: "quieta" },
    { n: c.nuevas, nombre: "Nuevas", que: "De esta semana, aún sin mover", filtro: "nueva" },
    { n: c.terminadas, nombre: "Terminadas", que: `En los últimos ${DIAS_TERMINADO} días`, tono: "verde" },
  ];
  return (
    <div className="contadores">
      {cajas.map((x) => {
        const dentro = <><span className="numero-grande">{x.n}</span><span className="fuerte">{x.nombre}</span><span className="nota">{x.que}</span></>;
        return enlace && x.filtro !== undefined
          ? <Link key={x.nombre} href={enlace(x.filtro)} scroll={false} className="contador-caja" data-tono={x.tono} aria-current={ver === x.filtro ? "true" : undefined}>{dentro}</Link>
          : <div key={x.nombre} className="contador-caja" data-tono={x.tono}>{dentro}</div>;
      })}
    </div>
  );
}
