import type { Avance, Premio } from "@/lib/crm/premios";
import { plata } from "@/lib/crm/formato";
import { Seccion } from "../seccion";
import { PagarPremios } from "./pagar-premios";

/** Por vendedor: en qué venta va, cuánto falta para su premio y los premios por pagar. */
export function AvanceVendedores({ filas, premios, conAcciones }: { filas: { id: number; nombre: string; avance: Avance }[]; premios: Premio[]; conAcciones: boolean }) {
  if (!filas.length) return null;
  const debe = (id: number) => premios.filter((p) => p.vendedor_id === id && p.estado === "por_pagar").reduce((s, p) => s + Number(p.valor_cop), 0);
  return (
    <Seccion titulo="Vendedores" cuenta={filas.length}>
      <div className="bloque">
        <div className="overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">Vendedor</th>
                <th scope="col" className="der">Ventas</th>
                <th scope="col" className="der">% de la próxima</th>
                <th scope="col" className="der">Han pagado sus clientes</th>
                <th scope="col" className="der">Para el premio</th>
                <th scope="col" className="der">Premio por pagar</th>
                {conAcciones && <th scope="col"><span className="sr-only">Acciones</span></th>}
              </tr>
            </thead>
            <tbody>
              {filas.map(({ id, nombre, avance: v }) => (
                <tr key={id}>
                  <td className="fuerte">{nombre}</td>
                  <td className="der num">{v.ventas}</td>
                  <td className="der num">{v.pct} %</td>
                  <td className="der num">{plata(v.pagado_cop)}</td>
                  <td className="der num">{v.meta_cop === null ? "Sin meta" : v.alcanzada_at ? `Ya gana el ${v.pct_premio} %` : `Faltan ${plata(v.falta_cop ?? 0)}`}</td>
                  <td className="der num fuerte">{plata(debe(id))}</td>
                  {conAcciones && <td>{debe(id) > 0 && <PagarPremios vendedorId={id} />}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Seccion>
  );
}
