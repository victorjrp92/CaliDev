"use client";

import { useState } from "react";
import type { Corrida } from "@/lib/crm/agentes/prospeccion";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Corre el agente sin esperar a mañana y cuenta qué hizo. */
export function BuscarAhora() {
  const [hecha, setHecha] = useState<Corrida | null>(null);
  const { enviando, error, correr } = useAccion();

  async function buscar() {
    setHecha(null);
    const r = await correr(() => llamar<{ corrida: Corrida }>("POST", "/prospectos/buscar", {}, { clave: crypto.randomUUID() }));
    if (r) setHecha(r.corrida);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={enviando} onClick={buscar} className="boton-secundario">{enviando ? "Buscando… tarda hasta un minuto" : "Buscar ahora"}</button>
      <p role="status" className="nota min-w-0 break-words">
        {hecha && (hecha.pausa ?? `${cuantos(hecha.leidas, "web leída", "webs leídas")}, ${cuantos(hecha.listas, "empresa calificada", "empresas calificadas")}, ${cuantos(hecha.cartas, "correo escrito", "correos escritos")}, ${cuantos(hecha.descartadas, "descartada", "descartadas")}.`)}
      </p>
      {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
