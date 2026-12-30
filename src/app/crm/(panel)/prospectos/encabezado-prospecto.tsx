import type { Prospecto } from "@/lib/crm/prospeccion/prospectos";

/** Nombre, ciudad, nota de Google, web si tiene y por qué encaja. Lo comparten la fila de llamar y la del correo. */
export function EncabezadoProspecto({ p, producto }: { p: Prospecto; producto: string }) {
  return (
    <>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="titulo-2 min-w-0 break-words">{p.nombre}</h2>
        <p className="nota min-w-0 break-words">
          {p.ciudad}{p.calificacion ? ` · ${Number(p.calificacion).toLocaleString("es-CO")} en Google, ${p.resenas} reseñas` : ""} · {p.url
            ? <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-[var(--acento-texto)] underline-offset-4 hover:underline">{p.dominio}</a>
            : "sin página web"}
        </p>
      </div>
      <ul className="flex flex-wrap gap-2" aria-label="Producto y por qué encaja">
        <li className="pill pill-info">{producto}</li>
        {p.razones.map((r) => <li key={r} className="pill pill-neutro">{r}</li>)}
      </ul>
    </>
  );
}
