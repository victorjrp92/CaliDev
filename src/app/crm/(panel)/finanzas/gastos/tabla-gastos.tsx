import type { Gasto } from "@/lib/crm/gastos";
import { FilaGasto } from "./fila-gasto";

/** Los gastos del mes; un omitido sigue en la lista, atenuado, para poder volverlo a apuntar. */
export function TablaGastos({ gastos, escribir, empresas }: { gastos: Gasto[]; escribir: boolean; empresas: { id: number; nombre: string }[] }) {
  return (
    <div className="bloque">
      <div className="overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Proveedor</th>
              <th scope="col">Concepto</th>
              <th scope="col">Categoría</th>
              <th scope="col">Cliente</th>
              <th scope="col" className="der">Valor</th>
              <th scope="col" className="der">En pesos</th>
              {escribir && <th scope="col"><span className="oculto">Acciones</span></th>}
            </tr>
          </thead>
          <tbody>
            {gastos.map((g) => <FilaGasto key={g.id} g={g} escribir={escribir} empresas={empresas} />)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
