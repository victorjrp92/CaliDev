import type { Regla } from "@/lib/crm/comisiones";
import { plata } from "@/lib/crm/formato";
import { fechaDia } from "../finanzas/fechas";
import { Vacio } from "../vacio";

const pct = (v: string) => `${Number(v)} %`;

/** Reglas de comisión con su vigencia. Nunca se editan: una nueva rige desde su fecha. */
export function TablaReglas({ reglas }: { reglas: Regla[] }) {
  if (!reglas.length) return <Vacio>Todavía no hay reglas: las comisiones nacen en 0 hasta que haya una.</Vacio>;
  return (
    <div className="bloque">
      <div className="overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr>
              <th scope="col">Vendedor</th>
              <th scope="col" className="der">% arranque</th>
              <th scope="col" className="der">% mensualidad</th>
              <th scope="col" className="der">Fijo al mes</th>
              <th scope="col" className="der">Meses</th>
              <th scope="col">Vigente desde</th>
            </tr>
          </thead>
          <tbody>
            {reglas.map((g) => (
              <tr key={g.id}>
                <td className="fuerte">{g.vendedor ?? "General"}{g.notas && <span className="nota block max-w-[220px] truncate" title={g.notas}>{g.notas}</span>}</td>
                <td className="der num">{pct(g.pct_arranque)}</td>
                <td className="der num">{pct(g.pct_mensual)}</td>
                <td className="der num">{plata(g.fijo_mensual_cop)}</td>
                <td className="der num">{g.meses_mensual}</td>
                <td className="num">{fechaDia(g.vigente_desde)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
