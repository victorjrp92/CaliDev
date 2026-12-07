"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { CamposRecurrente } from "./campos-recurrente";
import { cuerpoDeRecurrente, type FormRecurrente, recurrenteVacio } from "./formulario-recurrente";

type Respuesta = { apuntados: number; errores?: string[] };

const cargos = (n: number) => `${n} ${n === 1 ? "cargo" : "cargos"}`;

/** Alta de una suscripción o un gasto fijo: de ahí en adelante se apunta solo cada mes (o cada año). */
export function NuevoRecurrente({ empresas, mesActual }: { empresas: { id: number; nombre: string }[]; mesActual: string }) {
  const [f, setF] = useState<FormRecurrente>(() => recurrenteVacio(mesActual));
  const [clave, setClave] = useState(() => crypto.randomUUID());
  const [mensaje, setMensaje] = useState<string | null>(null);
  const { enviando, error, setError, correr } = useAccion();
  const pon = (k: keyof FormRecurrente) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setMensaje(null); setF({ ...f, [k]: e.target.value }); };

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    const c = cuerpoDeRecurrente(f);
    if ("error" in c) return setError(c.error);
    const r = await correr(() => llamar<Respuesta>("POST", "/recurrentes", c.cuerpo, { clave }));
    if (!r) return;
    const fallidos = r.errores?.length ?? 0;
    setMensaje(
      `Registrado. Se ${r.apuntados === 1 ? "apuntó" : "apuntaron"} ${cargos(r.apuntados)}.` +
      (fallidos ? ` ${cargos(fallidos)} no se pudieron apuntar (falta la tasa de ese día); se reintenta solo.` : ""),
    );
    setF(recurrenteVacio(mesActual));
    setClave(crypto.randomUUID());
  }

  return (
    <details className="bloque group px-4 py-3">
      <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Nueva suscripción o gasto fijo</summary>
      <form onSubmit={crear} className="mt-4 grid gap-4 sm:grid-cols-2">
        <CamposRecurrente f={f} pon={pon} empresas={empresas} />
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Guardando…" : "Registrar"}</button>
          {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
          {mensaje && <p role="status" className="text-[14px] text-[var(--ok)]">{mensaje}</p>}
        </div>
      </form>
    </details>
  );
}
