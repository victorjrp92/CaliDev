"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { CamposIngreso } from "./campos-ingreso";
import { cuerpoDeIngreso, type FormIngreso, INGRESO_VACIO } from "./formulario-ingreso";

/** Ingreso que no es un cobro de cliente (un desarrollo aparte, una consultoría, un patrocinio…), con la tasa de su día. */
export function NuevoIngreso({ empresas }: { empresas: { id: number; nombre: string }[] }) {
  const [f, setF] = useState<FormIngreso>(INGRESO_VACIO);
  const [clave, setClave] = useState(() => crypto.randomUUID());
  const [hecho, setHecho] = useState(false);
  const { enviando, error, setError, correr } = useAccion();
  const pon = (k: keyof FormIngreso) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setHecho(false); setF({ ...f, [k]: e.target.value }); };

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    const c = cuerpoDeIngreso(f, false);
    if ("error" in c) return setError(c.error);
    const r = await correr(() => llamar("POST", "/ingresos", c.cuerpo, { clave }));
    if (r) {
      setHecho(true);
      setF(INGRESO_VACIO);
      setClave(crypto.randomUUID());
    }
  }

  return (
    <details className="bloque group px-4 py-3">
      <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Registrar ingreso</summary>
      <form onSubmit={crear} className="mt-4 grid gap-4 sm:grid-cols-2">
        <CamposIngreso f={f} pon={pon} empresas={empresas} />
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Guardando…" : "Registrar ingreso"}</button>
          {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
          {hecho && <p role="status" className="text-[14px] text-[var(--ok)]">Ingreso registrado.</p>}
        </div>
      </form>
    </details>
  );
}
