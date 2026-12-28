"use client";

import { useState } from "react";
import { NOMBRE_METODO_PAGO } from "@/lib/crm/categorias-finanzas";
import { plata } from "@/lib/crm/formato";
import { llamar } from "@/lib/crm/llamar";
import type { Recurrente } from "@/lib/crm/recurrentes";
import { useAccion } from "@/lib/crm/use-accion";
import { fechaDia } from "../fechas";
import { CamposRecurrente } from "./campos-recurrente";
import { cuerpoDeRecurrente, type FormRecurrente, formDeRecurrente } from "./formulario-recurrente";

const ESTADO = { activo: ["Activo", "verde"], pausado: ["Pausado", "alerta"], termino: ["Terminó", undefined] } as const;

/** Una fila de fijos y suscripciones: pausar o reanudar, o editar en línea (lo ya apuntado no cambia). */
export function FilaRecurrente({ r, estado, escribir, empresas }: {
  r: Recurrente;
  estado: keyof typeof ESTADO;
  escribir: boolean;
  empresas: { id: number; nombre: string }[];
}) {
  const [editando, setEditando] = useState(false);
  const inicial = formDeRecurrente(r);
  const [f, setF] = useState<FormRecurrente>(inicial);
  const { enviando, error, setError, correr } = useAccion();
  const pon = (k: keyof FormRecurrente) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function guardar(ev: React.FormEvent) {
    ev.preventDefault();
    const c = cuerpoDeRecurrente(f, inicial);
    if ("error" in c) return setError(c.error);
    const ok = await correr(() => llamar("PATCH", `/recurrentes/${r.id}`, c.cuerpo));
    if (ok) setEditando(false);
  }

  if (editando) {
    return (
      <tr>
        <td colSpan={escribir ? 7 : 6}>
          <form onSubmit={guardar} className="grid gap-4 py-2 sm:grid-cols-2">
            <CamposRecurrente f={f} pon={pon} empresas={empresas} />
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Guardando…" : "Guardar cambios"}</button>
              <button type="button" disabled={enviando} onClick={() => { setEditando(false); setF(inicial); setError(null); }} className="boton-secundario">Cancelar</button>
              {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
            </div>
          </form>
        </td>
      </tr>
    );
  }

  const [texto, tono] = ESTADO[estado];
  return (
    <tr>
      <td>
        <span className="fuerte">{r.proveedor}</span>
        <span className="nota block">{r.concepto}</span>
      </td>
      <td>{r.categoria}</td>
      <td className="der num fuerte">{plata(r.valor, r.moneda)}{r.frecuencia === "anual" ? " al año" : " al mes"}</td>
      <td className="num">{fechaDia(r.proximo)}</td>
      <td>{r.metodo ? NOMBRE_METODO_PAGO[r.metodo] : "—"}</td>
      <td><span className="chip" data-tono={tono}>{texto}</span></td>
      {escribir && (
        <td>
          <div className="flex min-w-[150px] flex-col gap-1.5">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditando(true)} className="boton-chico">Editar</button>
              <button type="button" disabled={enviando} onClick={() => correr(() => llamar("PATCH", `/recurrentes/${r.id}`, { activo: !r.activo }))} className="boton-chico" data-tono={r.activo ? undefined : "si"}>
                {r.activo ? "Pausar" : "Reanudar"}
              </button>
            </div>
            {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
          </div>
        </td>
      )}
    </tr>
  );
}
