"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Resolver pide escribir qué se hizo; reabrir la devuelve a abierta. Un deploy no tiene acciones: es un registro. */
export function AccionesIncidencia({ id, estado }: { id: number; estado: "abierta" | "resuelta" }) {
  const [resolviendo, setResolviendo] = useState(false);
  const [resolucion, setResolucion] = useState("");
  const { enviando, error, correr } = useAccion();

  async function cambiar(cuerpo: Record<string, string>) {
    const r = await correr(() => llamar("PATCH", `/incidencias/${id}`, cuerpo, { clave: crypto.randomUUID() }));
    if (r) { setResolviendo(false); setResolucion(""); }
  }

  if (estado === "resuelta") {
    return (
      <span className="inline-flex flex-col gap-1">
        <button type="button" disabled={enviando} onClick={() => cambiar({ estado: "abierta" })} className="boton-chico">{enviando ? "Reabriendo…" : "Reabrir"}</button>
        {error && <span role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</span>}
      </span>
    );
  }
  if (!resolviendo) return <button type="button" onClick={() => setResolviendo(true)} className="boton-chico" data-tono="si">Resolver</button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); cambiar({ estado: "resuelta", resolucion }); }} className="flex w-full flex-col gap-2">
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-[var(--texto-2)]">Qué se hizo</span>
        <textarea required autoFocus rows={2} maxLength={5000} value={resolucion} onChange={(e) => setResolucion(e.target.value)} className="campo" />
      </label>
      <span className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={enviando} className="boton-chico" data-tono="si">{enviando ? "Guardando…" : "Marcar resuelta"}</button>
        <button type="button" disabled={enviando} onClick={() => setResolviendo(false)} className="boton-chico">Cancelar</button>
      </span>
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </form>
  );
}
