import type { Columna } from "@/lib/crm/tablero";
import { TarjetaTablero } from "./tarjeta-tablero";

/** Una etapa: su estrategia, su límite de días y las personas, lo más atrasado arriba. */
export function ColumnaTablero({ c, hrefCaso, abierta }: { c: Columna; hrefCaso: (id: number) => string; abierta: number | null }) {
  return (
    <section className="col-etapa" aria-label={c.nombre}>
      <header>
        <h2 className="titulo-3">{c.nombre} <span className="num font-normal text-[var(--texto-2)]">{c.tarjetas.length}</span></h2>
        <p className="col-estrategia">{c.estrategia}</p>
        <p className="col-estrategia">{c.limite ? `Se enfría a los ${c.limite} días` : (c.sinLimite ?? "Espera la cita")}</p>
      </header>
      {c.tarjetas.length
        ? c.tarjetas.map((t) => <TarjetaTablero key={t.id} t={t} href={hrefCaso(t.id)} abierta={abierta === t.id} />)
        : <p className="nota px-1.5 pb-1.5">{c.vacia ?? "Nadie aquí."}</p>}
    </section>
  );
}
