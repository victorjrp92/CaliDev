"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import type { InfoFlujo, TipoFlujo } from "@/lib/crm/flujos-textos";
import { Campo } from "../campo";

type Inicial = { asunto: string; cuerpo: string; dias: number; activo: boolean };

/** Texto, días y encendido de un flujo. Cambiar texto o días sube la versión: un flujo que envía solo queda sin aprobar. */
export function FormularioFlujo({ tipo, inicial, info }: { tipo: TipoFlujo; inicial: Inicial; info: InfoFlujo }) {
  const [asunto, setAsunto] = useState(inicial.asunto);
  const [cuerpo, setCuerpo] = useState(inicial.cuerpo);
  const [dias, setDias] = useState(String(inicial.dias));
  const [activo, setActivo] = useState(inicial.activo);
  const [guardado, setGuardado] = useState(false);
  const { enviando, error, setError, correr } = useAccion();

  const cambioTexto = asunto.trim() !== inicial.asunto || cuerpo.trim() !== inicial.cuerpo || dias !== String(inicial.dias);
  const cambio = cambioTexto || activo !== inicial.activo;

  async function guardar(ev: React.FormEvent) {
    ev.preventDefault();
    const n = Number(dias);
    if (!Number.isInteger(n) || n < 1) return setError("Los días tienen que ser un número entero, de 1 en adelante.");
    const cambios = {
      ...(asunto.trim() !== inicial.asunto ? { asunto: asunto.trim() } : {}),
      ...(cuerpo.trim() !== inicial.cuerpo ? { cuerpo: cuerpo.trim() } : {}),
      ...(n !== inicial.dias ? { dias: n } : {}),
      ...(activo !== inicial.activo ? { activo } : {}),
    };
    setGuardado(false);
    const r = await correr(() => llamar("PATCH", `/flujos/${tipo}`, cambios, { clave: crypto.randomUUID() }));
    if (r) setGuardado(true);
  }

  return (
    <form onSubmit={guardar} className="grid gap-4 sm:grid-cols-2" onChange={() => setGuardado(false)}>
      <Campo etiqueta="Asunto" className="sm:col-span-2">
        <input required maxLength={200} value={asunto} onChange={(e) => setAsunto(e.target.value)} className="campo" />
      </Campo>
      <Campo etiqueta="Texto" ayuda={`Variables que puedes usar: ${info.variables.join(" ")}`} className="sm:col-span-2">
        <textarea required rows={7} maxLength={5000} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} className="campo" />
      </Campo>
      <Campo etiqueta={info.dias}>
        <input type="number" inputMode="numeric" min={1} required value={dias} onChange={(e) => setDias(e.target.value)} className="campo" />
      </Campo>
      <label className="flex min-w-0 items-start gap-3 self-end pb-2 text-[14px]">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--acento)]" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
        <span className="min-w-0 break-words">Flujo activo</span>
      </label>
      {info.envia_solo && cambioTexto && <p className="nota sm:col-span-2">Cambiar el texto o los días lo deja sin aprobar.</p>}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={enviando || !cambio} className="boton-secundario">{enviando ? "Guardando…" : "Guardar"}</button>
        {guardado && <p role="status" className="text-[14px] text-[var(--ok)]">Guardado.</p>}
        {error && <p role="alert" className="min-w-0 break-words text-[14px] text-[var(--peligro)]">{error}</p>}
      </div>
    </form>
  );
}
