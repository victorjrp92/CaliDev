import type { Comision, EstadoComision } from "@/lib/crm/comisiones";
import { plata } from "@/lib/crm/formato";
import { Seccion } from "../seccion";
import { NOMBRE_ESTADO_COMISION } from "./estado-comision";
import { FilaComision } from "./fila-comision";

/** Las comisiones de un estado, con su total en pesos. */
export function GrupoComisiones({ estado, filas, conAcciones }: { estado: EstadoComision; filas: Comision[]; conAcciones: boolean }) {
  const acciones = conAcciones && (estado === "pactada" || estado === "por_pagar");
  const total = filas.reduce((s, c) => s + Number(c.valor_cop), 0);
  return (
    <Seccion titulo={NOMBRE_ESTADO_COMISION[estado]} cuenta={filas.length} accion={<span className="num nota">{plata(total)}</span>}>
      <div className="bloque">
        <div className="overflow-x-auto">
          <table className="tabla">
            <thead>
              <tr>
                <th scope="col">Venta</th>
                <th scope="col" className="der">Valor</th>
                <th scope="col">Primer pago</th>
                {acciones && <th scope="col">Acciones</th>}
              </tr>
            </thead>
            <tbody>{filas.map((c) => <FilaComision key={c.id} c={c} conAcciones={acciones} />)}</tbody>
          </table>
        </div>
      </div>
    </Seccion>
  );
}
