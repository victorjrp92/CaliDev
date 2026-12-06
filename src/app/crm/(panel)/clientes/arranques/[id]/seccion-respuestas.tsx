import type { Respuestas, Seccion, Valores } from "@/lib/arranque/esquema";
import { seccionCompleta, visible } from "@/lib/arranque/validar";
import { ValorArchivos } from "@/components/arranque/valor-archivos";

const texto = (v: Valores[string] | undefined) => (Array.isArray(v) ? v.join(", ") : v ?? "");

/** Una sección del arranque: los campos como ficha y las listas como tabla. */
export function SeccionRespuestas({ s, r }: { s: Seccion; r: Respuestas }) {
  const v = r[s.id];
  const ok = seccionCompleta(s, r);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-[17px] font-semibold">
        {s.titulo}
        <span className="chip" data-tono={ok ? "verde" : "alerta"}>{ok ? "Completa" : "Falta"}</span>
      </h2>
      {s.tipo === "lista" ? (
        Array.isArray(v) && v.length ? (
          <div className="bloque overflow-x-auto">
            <table className="tabla min-w-[640px]">
              <thead><tr>{s.campos.map((c) => <th key={c.id}>{c.etiqueta}</th>)}</tr></thead>
              <tbody>
                {v.map((it, i) => (
                  <tr key={i}>{s.campos.map((c) => <td key={c.id} className="align-top">{texto(it[c.id])}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="nota px-1">Sin datos todavía.</p>
      ) : (
        <dl className="bloque grid gap-x-6 gap-y-3 px-[18px] py-4 sm:grid-cols-2">
          {s.campos.filter((c) => visible(c, v && !Array.isArray(v) ? v : {})).map((c) => {
            const x = v && !Array.isArray(v) ? v[c.id] : undefined;
            const archivos = c.tipo === "archivos" || c.tipo === "muestras";
            return (
              <div key={c.id} className={archivos ? "sm:col-span-2" : undefined}>
                <dt className="nota">{c.etiqueta}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-[15px]">
                  {archivos ? <ValorArchivos campo={c} valor={Array.isArray(x) ? x : []} /> : texto(x) || <span className="text-[var(--texto-2)]">—</span>}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}
