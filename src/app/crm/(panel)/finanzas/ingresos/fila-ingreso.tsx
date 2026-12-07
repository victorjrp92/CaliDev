"use client";

import { useState } from "react";
import { NOMBRE_METODO_INGRESO } from "@/lib/crm/categorias-finanzas";
import { plata } from "@/lib/crm/formato";
import type { Ingreso } from "@/lib/crm/ingresos";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { fechaDia } from "../fechas";
import { BorrarIngreso } from "./borrar-ingreso";
import { CamposIngreso } from "./campos-ingreso";
import { cuerpoDeIngreso, type FormIngreso, formDeIngreso } from "./formulario-ingreso";

/** Una fila de otros ingresos; «Editar» la cambia por un formulario en línea con los mismos campos que al registrar. */
export function FilaIngreso({ i, escribir, empresas }: { i: Ingreso; escribir: boolean; empresas: { id: number; nombre: string }[] }) {
  const [editando, setEditando] = useState(false);
  const [f, setF] = useState<FormIngreso>(() => formDeIngreso(i));
  const { enviando, error, setError, correr } = useAccion();
  const pon = (k: keyof FormIngreso) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function guardar(ev: React.FormEvent) {
    ev.preventDefault();
    const c = cuerpoDeIngreso(f, true);
    if ("error" in c) return setError(c.error);
    const r = await correr(() => llamar("PATCH", `/ingresos/${i.id}`, c.cuerpo));
    if (r) setEditando(false);
  }

  if (editando) {
    return (
      <tr>
        <td colSpan={escribir ? 8 : 7}>
          <form onSubmit={guardar} className="grid gap-4 py-2 sm:grid-cols-2">
            <CamposIngreso f={f} pon={pon} empresas={empresas} />
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Guardando…" : "Guardar cambios"}</button>
              <button type="button" disabled={enviando} onClick={() => { setEditando(false); setF(formDeIngreso(i)); setError(null); }} className="boton-secundario">Cancelar</button>
              {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
            </div>
          </form>
        </td>
      </tr>
    );
  }

  return (
    <tr>
      <td className="num">{fechaDia(i.fecha)}</td>
      <td className="fuerte">{i.fuente}</td>
      <td>
        {i.concepto}
        {i.notas && <span className="nota block">{i.notas}</span>}
      </td>
      <td>{i.categoria}</td>
      <td>{i.metodo ? NOMBRE_METODO_INGRESO[i.metodo] : "—"}</td>
      <td className="der num fuerte">{plata(i.valor, i.moneda)}</td>
      <td className="der num">{plata(i.valor_cop)}</td>
      {escribir && (
        <td>
          <div className="flex min-w-[150px] flex-wrap items-start gap-2">
            <button type="button" onClick={() => setEditando(true)} className="boton-chico">Editar</button>
            <BorrarIngreso id={i.id} />
          </div>
        </td>
      )}
    </tr>
  );
}
