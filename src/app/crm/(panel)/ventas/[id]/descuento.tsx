"use client";

import Link from "@/app/crm/(panel)/enlace";
import { useState } from "react";
import { conDescuento, franjaDescuento, MOTIVOS_DESCUENTO, type MotivoDescuento } from "@/lib/crm/descuento-limites";
import { plata } from "@/lib/crm/formato";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";

const FRANJA = {
  recomendado: { clase: "pill-ok", texto: "Recomendado" },
  alto: { clase: "pill-aviso", texto: "Por encima de lo recomendado" },
  aprobacion: { clase: "bg-[var(--peligro-fondo)] text-[var(--peligro)]", texto: "Pasa del tope: irá a Aprobaciones" },
} as const;

/** Cotizar el arranque con el precio de lista menos un descuento. Hasta el tope se aplica; por encima queda en Aprobaciones. */
export function Descuento({ id, lista, moneda, pctInicial }: { id: number; lista: number; moneda: string; pctInicial: number | null }) {
  const [pct, setPct] = useState(pctInicial === null ? "0" : String(pctInicial));
  const [motivo, setMotivo] = useState<"" | MotivoDescuento>("");
  const [detalle, setDetalle] = useState("");
  const [aviso, setAviso] = useState<{ pendiente: boolean } | null>(null);
  const { enviando, error, setError, correr } = useAccion();
  const n = pct.trim() ? Number(pct.trim().replace(",", ".")) : NaN;
  const valido = Number.isFinite(n) && n >= 0 && n <= 100;
  const franja = valido ? franjaDescuento(n) : null;
  const sinMotivo = valido && n > 0;

  async function aplicar(ev: React.FormEvent) {
    ev.preventDefault();
    setAviso(null);
    if (!valido) return setError("El descuento es un número de 0 a 100.");
    if (sinMotivo && !motivo) return setError("Elige el motivo del descuento.");
    if (sinMotivo && motivo === "otro" && !detalle.trim()) return setError("Con motivo «otro», escribe cuál.");
    const cuerpo = sinMotivo ? { pct: n, motivo, ...(detalle.trim() ? { detalle: detalle.trim() } : {}) } : { pct: 0 };
    const r = await correr(() => llamar<{ estado: "aplicado" | "pendiente" }>("POST", `/oportunidades/${id}/descuento`, cuerpo, { clave: crypto.randomUUID() }));
    if (r) setAviso({ pendiente: r.estado === "pendiente" });
  }

  return (
    <form onSubmit={aplicar} className="bloque grid gap-4 px-[18px] py-4 sm:grid-cols-2">
      <p className="flex min-w-0 flex-col gap-0.5 sm:col-span-2">
        <span className="nota">Precio de lista</span>
        <span className="cifra num text-[17px]">{plata(lista, moneda)}</span>
      </p>
      <Campo etiqueta="Descuento (%)" ayuda="Sin puntos de miles; con coma o punto para decimales.">
        <input inputMode="decimal" value={pct} onChange={(e) => { setAviso(null); setPct(e.target.value); }} className="campo num" />
      </Campo>
      <div className="flex min-w-0 flex-col justify-end gap-1.5 pb-1">
        {franja && <span className={`pill w-fit !whitespace-normal ${FRANJA[franja].clase}`}>{FRANJA[franja].texto}</span>}
        {valido && <p className="num text-[14px]"><span className="nota">Arranque con descuento: </span><span className="fuerte">{plata(conDescuento(lista, n), moneda)}</span></p>}
      </div>
      {sinMotivo && (
        <>
          <Campo etiqueta="Motivo">
            <select value={motivo} onChange={(e) => setMotivo(e.target.value as "" | MotivoDescuento)} className="campo">
              <option value="">Elige el motivo</option>
              {(Object.keys(MOTIVOS_DESCUENTO) as MotivoDescuento[]).map((k) => <option key={k} value={k}>{MOTIVOS_DESCUENTO[k]}</option>)}
            </select>
          </Campo>
          <Campo etiqueta={motivo === "otro" ? "Cuál (obligatorio)" : "Detalle (opcional)"}>
            <input maxLength={300} value={detalle} onChange={(e) => setDetalle(e.target.value)} className="campo" />
          </Campo>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={enviando} className="boton-secundario">{enviando ? "Enviando…" : franja === "aprobacion" ? "Pedir aprobación" : "Aplicar descuento"}</button>
        {aviso && (
          <p role="status" className="text-[14px] text-[var(--ok)]">
            {aviso.pendiente ? <>Quedó en <Link href="/crm/aprobaciones" className="font-semibold">Aprobaciones</Link>.</> : "Descuento aplicado."}
          </p>
        )}
        {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
      </div>
    </form>
  );
}
