import type { FilaGoogle } from "@/lib/crm/web/google";
import { Vacio } from "../vacio";

/** En qué puesto sale la página en Google y para qué búsquedas. */
export function Google({ filas }: { filas: FilaGoogle[] }) {
  if (!filas.length) return <Vacio>Sin datos de Google. Aparecen con el informe del lunes, cuando Search Console esté conectado.</Vacio>;
  return (
    <div className="bloque">
      <div className="overflow-x-auto">
        <table className="tabla">
          <thead>
            <tr>
              <th scope="col">Búsqueda</th>
              <th scope="col" className="der">Puesto</th>
              <th scope="col" className="der">Vistas</th>
              <th scope="col" className="der">Entraron</th>
            </tr>
          </thead>
          <tbody>
            {filas.slice(0, 15).map((f) => (
              <tr key={`${f.consulta}·${f.pagina}`}>
                <td><span className="fuerte">{f.consulta}</span><span className="nota block text-[12.5px]">{f.pagina}</span></td>
                <td className="der num">{Math.round(f.posicion)}</td>
                <td className="der num">{f.impresiones}</td>
                <td className="der num">{f.clics}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
