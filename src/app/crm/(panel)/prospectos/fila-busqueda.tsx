"use client";

import { fecha } from "@/lib/crm/formato";
import { llamar } from "@/lib/crm/llamar";
import type { Busqueda } from "@/lib/crm/prospeccion/prospectos";
import { useAccion } from "@/lib/crm/use-accion";

/** Qué se busca, dónde, cuándo fue la última vez, qué ha dado y si está encendida. */
export function FilaBusqueda({ b, producto, puedeEditar }: { b: Busqueda; producto: string; puedeEditar: boolean }) {
  const { enviando, error, correr } = useAccion();
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-[18px] py-3">
      <div className="min-w-0">
        <p className="fuerte break-words">«{b.que}» en {b.ciudad} <span className={`pill ${b.activa ? "pill-ok" : "pill-neutro"}`}>{b.activa ? "Encendida" : "Apagada"}</span></p>
        <p className="nota break-words">
          Para {producto} · {b.ultima_at ? `última vez el ${fecha(b.ultima_at)}` : "sin correr todavía"} · {b.encontrados} empresas, {b.contactados} contactadas, {b.respondieron} respondieron · {Number(b.costo_usd).toLocaleString("es-CO", { maximumFractionDigits: 3 })} USD
        </p>
        {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
      </div>
      {puedeEditar && <button type="button" disabled={enviando} onClick={() => correr(() => llamar("PATCH", `/busquedas/${b.id}`, { activa: !b.activa }))} className="boton-chico">{b.activa ? "Apagar" : "Encender"}</button>}
    </li>
  );
}
