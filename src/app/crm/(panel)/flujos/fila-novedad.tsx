import { fecha } from "@/lib/crm/formato";
import type { Novedad } from "@/lib/crm/novedades";
import { AccionesNovedad } from "./acciones-novedad";

const ESTADO: Record<Novedad["estado"], { clase: string; texto: string }> = {
  borrador: { clase: "pill-info", texto: "Borrador" },
  aprobada: { clase: "pill-ok", texto: "Aprobada" },
  descartada: { clase: "pill-neutro", texto: "Descartada" },
};

/** Una novedad: estado, a quién va, quién la escribió, cuántos correos salieron y qué se puede hacer con ella. */
export function FilaNovedad({ n, puedeAprobar, puedeDescartar }: { n: Novedad; puedeAprobar: boolean; puedeDescartar: boolean }) {
  const e = ESTADO[n.estado];
  return (
    <li className="flex min-w-0 flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="fuerte min-w-0 break-words">{n.titulo}</span>
        <span className={`pill ${e.clase}`}>{e.texto}</span>
      </div>
      <p className="whitespace-pre-wrap break-words text-[14px] text-[var(--texto-2)]">{n.cuerpo}</p>
      <p className="nota break-words">
        {n.producto ?? "Todos los clientes"} · {n.autor ?? "Sin autor"} · {fecha(n.created_at)} · {n.enviados === 1 ? "1 enviado" : `${n.enviados} enviados`}
      </p>
      <AccionesNovedad id={n.id} puedeAprobar={puedeAprobar && n.estado === "borrador"} puedeDescartar={puedeDescartar && n.estado !== "descartada"} />
    </li>
  );
}
