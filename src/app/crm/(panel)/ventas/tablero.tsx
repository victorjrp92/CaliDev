import type { Columna } from "@/lib/crm/tablero";
import { ColumnaTablero } from "./columna-tablero";

/** Las columnas de un tablero, de izquierda a derecha; en el teléfono se desplazan de lado. `amplio`: las columnas se reparten toda la pantalla. */
export function Tablero({ columnas, hrefCaso, abierta, amplio = false }: { columnas: Columna[]; hrefCaso: (id: number) => string; abierta: number | null; amplio?: boolean }) {
  return (
    <div className={`tablero -mx-4 px-4 md:-mx-7 md:px-7 ${amplio ? "tablero-amplio" : ""}`}>
      {columnas.map((c) => <ColumnaTablero key={c.clave} c={c} hrefCaso={hrefCaso} abierta={abierta} />)}
    </div>
  );
}
