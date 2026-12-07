"use client";

import { useState } from "react";
import { NOMBRE_TIPO_GASTO } from "@/lib/crm/categorias-finanzas";
import { plata } from "@/lib/crm/formato";
import type { Gasto } from "@/lib/crm/gastos";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { fechaDia } from "../fechas";
import { BorrarGasto } from "./borrar-gasto";
import { CamposGasto } from "./campos-gasto";
import { cuerpoDeGasto, type FormGasto, formDeGasto } from "./formulario-gasto";
import { VolverAApuntar } from "./volver-a-apuntar";

/** Una fila de gastos; «Editar» la cambia por un formulario en línea con los mismos campos que al registrar. */
export function FilaGasto({ g, escribir, empresas }: { g: Gasto; escribir: boolean; empresas: { id: number; nombre: string }[] }) {
  const [editando, setEditando] = useState(false);
  const [f, setF] = useState<FormGasto>(() => formDeGasto(g));
  const { enviando, error, setError, correr } = useAccion();
  const omitido = g.estado === "saltado";
  const pon = (k: keyof FormGasto) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function guardar(ev: React.FormEvent) {
    ev.preventDefault();
    const c = cuerpoDeGasto(f, true);
    if ("error" in c) return setError(c.error);
    const r = await correr(() => llamar("PATCH", `/gastos/${g.id}`, c.cuerpo));
    if (r) setEditando(false);
  }

  if (editando) {
    return (
      <tr>
        <td colSpan={escribir ? 8 : 7}>
          <form onSubmit={guardar} className="grid gap-4 py-2 sm:grid-cols-2">
            <CamposGasto f={f} pon={pon} empresas={empresas} />
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Guardando…" : "Guardar cambios"}</button>
              <button type="button" disabled={enviando} onClick={() => { setEditando(false); setF(formDeGasto(g)); setError(null); }} className="boton-secundario">Cancelar</button>
              {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
            </div>
          </form>
        </td>
      </tr>
    );
  }

  return (
    <tr className={omitido ? "gasto-omitido" : undefined}>
      <td className="num">{fechaDia(g.fecha)}</td>
      <td className="fuerte">{g.proveedor}</td>
      <td>
        {g.concepto}
        {g.notas && <span className="nota block">{g.notas}</span>}
      </td>
      <td>
        <span className="flex flex-wrap items-center gap-1.5">
          {g.categoria ?? "—"}
          <span className="chip" data-tono={g.tipo === "fijo" ? "info" : undefined}>{NOMBRE_TIPO_GASTO[g.tipo]}</span>
          {g.recurrente_id !== null && <span className="chip">Suscripción</span>}
          {omitido && <span className="chip" data-tono="alerta">Omitido</span>}
        </span>
      </td>
      <td>{g.empresa ?? "—"}</td>
      <td className="der num fuerte valor-gasto">{plata(g.valor, g.moneda)}</td>
      <td className="der num valor-gasto">{plata(g.valor_cop)}</td>
      {escribir && (
        <td>
          <div className="flex min-w-[150px] flex-wrap items-start gap-2">
            <button type="button" onClick={() => setEditando(true)} className="boton-chico">Editar</button>
            {omitido ? <VolverAApuntar id={g.id} /> : <BorrarGasto id={g.id} omitir={g.recurrente_id !== null} />}
          </div>
        </td>
      )}
    </tr>
  );
}
