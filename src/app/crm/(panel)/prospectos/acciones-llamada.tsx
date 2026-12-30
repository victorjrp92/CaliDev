"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";

type Props = { id: number; telefono: string; motivos: Record<string, string>; puedeEscribir: boolean };

/** Llamar y marcar qué pasó. «No contesta» es un toque; las otras dos piden lo mínimo que sirve después. */
export function AccionesLlamada({ id, telefono, motivos, puedeEscribir }: Props) {
  const [abierta, setAbierta] = useState<"interesado" | "no_sirve" | null>(null);
  const [motivo, setMotivo] = useState("");
  const [nota, setNota] = useState("");
  const { enviando, error, correr } = useAccion();
  const router = useRouter();

  async function marcar(resultado: string) {
    const r = await correr(() => llamar<{ prospecto: { oportunidad_id: number | null } }>("POST", `/prospectos/${id}/llamada`, { resultado, motivo: resultado === "no_sirve" ? motivo : null, nota: nota.trim() }, { clave: crypto.randomUUID() }));
    if (r?.prospecto.oportunidad_id) router.push(`/crm/ventas/${r.prospecto.oportunidad_id}`);
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 border-t border-[var(--linea)] pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <a href={`tel:${telefono}`} className="boton num">Llamar al {telefono}</a>
        {puedeEscribir && (
          <>
            <button type="button" disabled={enviando} onClick={() => { setAbierta(null); void marcar("no_contesta"); }} className="boton-chico">No contesta</button>
            <button type="button" disabled={enviando} aria-expanded={abierta === "interesado"} onClick={() => setAbierta(abierta === "interesado" ? null : "interesado")} className="boton-chico">Interesado</button>
            <button type="button" disabled={enviando} aria-expanded={abierta === "no_sirve"} onClick={() => setAbierta(abierta === "no_sirve" ? null : "no_sirve")} className="boton-chico" data-tono="no">No sirve</button>
          </>
        )}
      </div>
      {abierta && (
        <form onSubmit={(e) => { e.preventDefault(); void marcar(abierta); }} className="grid max-w-[68ch] gap-3">
          {abierta === "no_sirve" && (
            <Campo etiqueta="¿Por qué no sirve?" ayuda="Con esto el agente deja de traer empresas así.">
              <select required value={motivo} onChange={(e) => setMotivo(e.target.value)} className="campo">
                <option value="">Elige un motivo</option>
                {Object.entries(motivos).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </Campo>
          )}
          <Campo etiqueta={motivo === "otro" && abierta === "no_sirve" ? "¿Cuál?" : abierta === "interesado" ? "¿Qué dijo? (opcional)" : "Nota (opcional)"}>
            <input required={abierta === "no_sirve" && motivo === "otro"} maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} className="campo" />
          </Campo>
          <button type="submit" disabled={enviando} className="boton w-fit">{enviando ? "Guardando…" : abierta === "interesado" ? "Pasar a Ventas" : "Descartar"}</button>
        </form>
      )}
      {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
