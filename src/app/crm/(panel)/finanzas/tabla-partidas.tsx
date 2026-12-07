import type { Partida } from "@/lib/crm/finanzas";
import { plata } from "@/lib/crm/formato";
import { Vacio } from "../vacio";

/** Las partidas de un mes por categoría, de mayor a menor, con una barra proporcional a la mayor. `conTipo` añade el chip Fijo/Variable. */
export function TablaPartidas({ partidas, color, conTipo = false, vacio }: { partidas: Partida[]; color: string; conTipo?: boolean; vacio: string }) {
  if (!partidas.length) return <Vacio>{vacio}</Vacio>;
  const ordenadas = [...partidas].sort((x, y) => y.total_cop - x.total_cop);
  const mayor = Math.max(...ordenadas.map((p) => p.total_cop), 1);
  return (
    <div className="bloque">
      <div className="overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr>
              <th scope="col">Categoría</th>
              <th scope="col" className="der">Total</th>
              <th scope="col"><span className="oculto">Proporción</span></th>
            </tr>
          </thead>
          <tbody>
            {ordenadas.map((p) => (
              <tr key={`${p.tipo}·${p.categoria}`}>
                <td>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="fuerte">{p.categoria}</span>
                    {conTipo && p.tipo !== "ingreso" && <span className="chip" data-tono={p.tipo === "fijo" ? "info" : undefined}>{p.tipo === "fijo" ? "Fijo" : "Variable"}</span>}
                  </span>
                </td>
                <td className="der num">{plata(p.total_cop)}</td>
                <td className="w-[38%]">
                  <div className="barra-partida" aria-hidden="true"><span style={{ width: `${Math.max(2, Math.round((p.total_cop / mayor) * 100))}%`, background: color }} /></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
