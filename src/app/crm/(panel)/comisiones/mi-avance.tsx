import type { Avance, Premio } from "@/lib/crm/premios";
import { fecha, plata } from "@/lib/crm/formato";
import { CifraResumen } from "../finanzas/cifra-resumen";
import { Seccion } from "../seccion";
import { EstadoComision } from "./estado-comision";

/** Lo que ve el vendedor: en qué cliente va, cuánto le falta para el premio y los premios que ya ganó. */
export function MiAvance({ avance: v, premios }: { avance: Avance; premios: Premio[] }) {
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <CifraResumen titulo="Tu próxima venta" valor={`${v.pct} %`} nota={`Es tu cliente N.º ${v.siguiente}: ganas el ${v.pct} % del arranque`} />
        {v.meta_cop !== null && (v.alcanzada_at
          ? <CifraResumen titulo="Premio activo" valor={`${v.pct_premio} %`} nota="De cada mensualidad que paguen los clientes que conseguiste" />
          : <CifraResumen titulo="Para tu premio faltan" valor={plata(v.falta_cop ?? 0)} nota={`Tus clientes han pagado ${plata(v.pagado_cop)} de ${plata(v.meta_cop)}. Al llegar ganas el ${v.pct_premio} % de sus mensualidades`} />)}
      </div>
      {premios.length > 0 && (
        <Seccion titulo="Premios por mensualidades" cuenta={premios.length}>
          <div className="bloque">
            <div className="overflow-x-auto">
              <table className="tabla">
                <thead><tr><th scope="col">Cliente</th><th scope="col" className="der">Premio</th><th scope="col">Estado</th><th scope="col">Pago del cliente</th></tr></thead>
                <tbody>
                  {premios.map((p) => (
                    <tr key={p.id}>
                      <td className="fuerte">{p.empresa ?? "Sin empresa"}</td>
                      <td className="der num fuerte">{plata(p.valor_cop)}</td>
                      <td><EstadoComision estado={p.estado === "pagada" ? "pagada" : "por_pagar"} /></td>
                      <td className="num">{fecha(p.pagado_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Seccion>
      )}
    </>
  );
}
