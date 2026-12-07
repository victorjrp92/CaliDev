"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { CamposGasto } from "./campos-gasto";
import { cuerpoDeGasto, type FormGasto, GASTO_VACIO } from "./formulario-gasto";

/** Gasto con la tasa de su día. La empresa es opcional: si se pone, el gasto cuenta en el margen de ese cliente. */
export function NuevoGasto({ empresas }: { empresas: { id: number; nombre: string }[] }) {
  const [f, setF] = useState<FormGasto>(GASTO_VACIO);
  const [clave, setClave] = useState(() => crypto.randomUUID());
  const [hecho, setHecho] = useState(false);
  const { enviando, error, setError, correr } = useAccion();
  const pon = (k: keyof FormGasto) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setHecho(false); setF({ ...f, [k]: e.target.value }); };

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    const c = cuerpoDeGasto(f, false);
    if ("error" in c) return setError(c.error);
    const r = await correr(() => llamar("POST", "/gastos", c.cuerpo, { clave }));
    if (r) {
      setHecho(true);
      setF(GASTO_VACIO);
      setClave(crypto.randomUUID());
    }
  }

  return (
    <details className="bloque group px-4 py-3">
      <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Registrar gasto</summary>
      <form onSubmit={crear} className="mt-4 grid gap-4 sm:grid-cols-2">
        <CamposGasto f={f} pon={pon} empresas={empresas} ayudaFijo />
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Guardando…" : "Registrar gasto"}</button>
          {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
          {hecho && <p role="status" className="text-[14px] text-[var(--ok)]">Gasto registrado.</p>}
        </div>
      </form>
    </details>
  );
}
