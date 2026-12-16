import Link from "@/app/crm/(panel)/enlace";
import type { Comision } from "@/lib/crm/comisiones";
import { fecha, plata } from "@/lib/crm/formato";
import { CifraResumen } from "../finanzas/cifra-resumen";
import { Seccion } from "../seccion";
import { Vacio } from "../vacio";
import { EstadoComision } from "./estado-comision";

const suma = (cs: Comision[], estado: Comision["estado"]) => cs.filter((c) => c.estado === estado).reduce((s, c) => s + Number(c.valor_cop), 0);

/** Lo que ve el vendedor: tres cifras y sus ventas con la comisión de cada una. Sin acciones. */
export function MisVentas({ comisiones }: { comisiones: Comision[] }) {
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <CifraResumen titulo="Pactado" valor={plata(suma(comisiones, "pactada"))} nota="Esperando el primer pago del cliente" />
        <CifraResumen titulo="Por pagar" valor={plata(suma(comisiones, "por_pagar"))} nota="El cliente ya pagó: falta que te la paguen" />
        <CifraResumen titulo="Pagado" valor={plata(suma(comisiones, "pagada"))} />
      </div>
      <Seccion titulo="Tus ventas" cuenta={comisiones.length}>
        {comisiones.length ? (
          <div className="bloque">
            <div className="overflow-x-auto">
              <table className="tabla">
                <thead>
                  <tr>
                    <th scope="col">Venta</th>
                    <th scope="col" className="der">Comisión</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Primer pago</th>
                    <th scope="col" className="der">Arranque pactado</th>
                  </tr>
                </thead>
                <tbody>
                  {comisiones.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link href={`/crm/ventas/${c.oportunidad_id}`} className="font-medium text-[var(--acento-texto)] underline-offset-4 hover:underline">{c.oportunidad}</Link>
                        <span className="nota block">{c.empresa ?? "Sin empresa"}</span>
                      </td>
                      <td className="der num fuerte">{plata(c.valor_cop)}</td>
                      <td>
                        <EstadoComision estado={c.estado} />
                        {c.estado === "anulada" && c.anulada_motivo && <span className="nota block max-w-[200px] truncate" title={c.anulada_motivo}>{c.anulada_motivo}</span>}
                      </td>
                      <td className="num">{c.primer_pago_at ? fecha(c.primer_pago_at) : "Pendiente"}</td>
                      <td className="der num">{plata(c.valor_arranque, c.moneda)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : <Vacio>Todavía no tienes ventas ganadas. Cuando cierres una, su comisión aparece aquí.</Vacio>}
      </Seccion>
    </>
  );
}
