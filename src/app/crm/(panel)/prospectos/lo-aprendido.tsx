import type { Leccion } from "@/lib/crm/prospeccion/aprendizaje";
import { productoDe } from "@/lib/crm/prospeccion/productos";
import { Seccion } from "../seccion";

/** Qué tipos de empresa suben o bajan en la búsqueda por lo que marcaron los vendedores. */
export function LoAprendido({ lecciones }: { lecciones: Leccion[] }) {
  if (!lecciones.length) return null;
  return (
    <Seccion titulo="Lo que aprendió de las llamadas" cuenta={lecciones.length}>
      <ul className="bloque flex flex-col divide-y divide-[var(--linea)]">
        {lecciones.map((l) => (
          <li key={`${l.producto}-${l.categoria}`} className="min-w-0 px-[18px] py-3">
            <p className="fuerte break-words">{l.categoria} <span className={`pill ${l.ajuste > 0 ? "pill-ok" : "pill-aviso"}`}>{l.ajuste > 0 ? "Trae más" : "Trae menos"}</span></p>
            <p className="nota break-words">Para {productoDe(l.producto)?.nombre ?? l.producto} · {l.respuestas} respuestas: {l.interesados} con interés, {l.fuera} fuera de lo que buscamos</p>
          </li>
        ))}
      </ul>
    </Seccion>
  );
}
