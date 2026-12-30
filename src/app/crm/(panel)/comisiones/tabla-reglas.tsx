import type { Regla } from "@/lib/crm/comisiones";
import { plata } from "@/lib/crm/formato";
import { fechaDia } from "../finanzas/fechas";
import { Vacio } from "../vacio";

const pct = (v: string | number) => `${Number(v)} %`;

/** «40 % hasta la venta 5 · 20 % hasta la 15 · 15 % después». */
const arranque = (g: Regla) =>
  g.tramos ? g.tramos.map((t, i) => `${pct(t.pct)} ${t.hasta === null ? "después" : i === 0 ? `hasta la venta ${t.hasta}` : `hasta la ${t.hasta}`}`).join(" · ") : pct(g.pct_arranque);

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
              <th scope="col">% arranque</th>
              <th scope="col" className="der">% mensualidad</th>
              <th scope="col" className="der">Fijo al mes</th>
              <th scope="col" className="der">Meses</th>
              <th scope="col">Premio</th>
              <th scope="col">Vigente desde</th>
            </tr>
          </thead>
          <tbody>
            {reglas.map((g) => (
              <tr key={g.id}>
                <td className="fuerte">{g.vendedor ?? "General"}{g.notas && <span className="nota block max-w-[220px] truncate" title={g.notas}>{g.notas}</span>}</td>
                <td className="num">{arranque(g)}</td>
                <td className="der num">{pct(g.pct_mensual)}</td>
                <td className="der num">{plata(g.fijo_mensual_cop)}</td>
                <td className="der num">{g.meses_mensual}</td>
                <td className="num">{g.meta_cop ? `${pct(g.pct_premio ?? 0)} de las mensualidades al llegar a ${plata(g.meta_cop)}` : "Sin premio"}</td>
                <td className="num">{fechaDia(g.vigente_desde)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
