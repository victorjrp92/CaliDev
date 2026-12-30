"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** El cuadro de respuesta. Contestar calla al asistente en esta conversación, y se avisa antes. */
export function Responder({ id, canal, maximo, callaAgente, queda }: { id: number; canal: string; maximo: number; callaAgente: boolean; queda: string | null }) {
  const [texto, setTexto] = useState("");
  const { enviando, error, correr } = useAccion();
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await correr(() => llamar("POST", `/conversaciones/${id}/mensajes`, { texto }, { clave: crypto.randomUUID() }))) setTexto("");
  };
  return (
    <form onSubmit={enviar} className="flex flex-col gap-2.5 px-4 py-3">
      <label className="flex flex-col gap-1.5">
        <span className="nota">Responder por {canal}{queda ? ` · quedan ${queda} para escribirle` : ""}</span>
        <textarea rows={3} required maxLength={maximo} value={texto} onChange={(e) => setTexto(e.target.value)} className="campo" />
      </label>
      {error && <p role="alert" className="min-w-0 break-words text-[14px] text-[var(--peligro)]">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="nota min-w-0">{callaAgente ? "Si respondes, el asistente deja de contestar aquí." : ""}</span>
        <button type="submit" disabled={enviando || !texto.trim()} className="boton">{enviando ? "Enviando…" : "Enviar"}</button>
      </div>
    </form>
  );
}
