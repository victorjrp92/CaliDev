import type { Recurrente } from "@/lib/crm/recurrentes";
import { FilaRecurrente } from "./fila-recurrente";

/** La lista de fijos o de suscripciones; `hoy` («AAAA-MM-DD») decide cuáles ya terminaron. */
export function TablaRecurrentes({ filas, hoy, escribir, empresas }: { filas: Recurrente[]; hoy: string; escribir: boolean; empresas: { id: number; nombre: string }[] }) {
  return (
    <div className="bloque">
      <div className="overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr>
              <th scope="col">Proveedor</th>
              <th scope="col">Categoría</th>
              <th scope="col" className="der">Valor</th>
              <th scope="col">Próximo cargo</th>
              <th scope="col">Medio</th>
              <th scope="col">Estado</th>
              {escribir && <th scope="col"><span className="oculto">Acciones</span></th>}
            </tr>
          </thead>
          <tbody>
            {filas.map((r) => (
              <FilaRecurrente key={r.id} r={r} escribir={escribir} empresas={empresas}
                estado={!r.activo ? "pausado" : r.fin && r.fin < hoy ? "termino" : "activo"} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
