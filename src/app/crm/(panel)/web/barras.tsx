import { Vacio } from "../vacio";

export type FilaBarra = { clave: string; nombre: string; valor: number; texto: string; nota?: string };

/** Lista con una barra por fila, todas del mismo color y medidas contra la mayor. El número va escrito: la barra solo ayuda a comparar. */
export function Barras({ filas, vacio, tope = 8 }: { filas: FilaBarra[]; vacio: string; tope?: number }) {
  if (!filas.length) return <Vacio>{vacio}</Vacio>;
  const mayor = Math.max(...filas.map((f) => f.valor), 1);
  const sobran = filas.length - tope;
  return (
    <div className="bloque">
      <ul className="flex flex-col divide-y divide-[var(--linea)]">
        {filas.slice(0, tope).map((f) => (
          <li key={f.clave} className="flex flex-col gap-1.5 px-[18px] py-3">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words text-[14px]">{f.nombre}</span>
              <span className="num shrink-0 text-[14px] font-semibold">{f.texto}</span>
            </span>
            <span className="barra-partida block" aria-hidden="true">
              <span style={{ width: `${f.valor ? Math.max(2, Math.round((f.valor / mayor) * 100)) : 0}%`, background: "var(--acento)" }} />
            </span>
            {f.nota && <span className="nota text-[12.5px]">{f.nota}</span>}
          </li>
        ))}
      </ul>
      {sobran > 0 && <p className="nota border-t border-[var(--linea)] px-[18px] py-2.5 text-[12.5px]">Y {sobran} más con menos.</p>}
    </div>
  );
}
