"use client";

import { useState } from "react";
import { paraInputFecha } from "@/lib/crm/formato";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";

type Estado = { vendedor: string; arranque: string; mensual: string; fijo: string; meses: string; desde: string };

const vacio = (): Estado => ({ vendedor: "", arranque: "", mensual: "", fijo: "", meses: "", desde: paraInputFecha(new Date()) });
const numero = (t: string) => (t.trim() ? Number(t.trim().replace(",", ".")) : 0);

/** Regla de comisión nueva: general o de un vendedor, desde una fecha. No cambia las comisiones ya pactadas. */
export function NuevaRegla({ vendedores }: { vendedores: { id: number; nombre: string }[] }) {
  const [f, setF] = useState<Estado>(vacio);
  const [clave, setClave] = useState(() => crypto.randomUUID());
  const [hecho, setHecho] = useState(false);
  const { enviando, error, setError, correr } = useAccion();
  const pon = (k: keyof Estado) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setHecho(false); setF({ ...f, [k]: e.target.value }); };

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    const n = [f.arranque, f.mensual, f.fijo, f.meses].map(numero);
    if (n.some((x) => !Number.isFinite(x) || x < 0)) return setError("Los números van sin puntos de miles y no pueden ser negativos.");
    const r = await correr(() => llamar("POST", "/comisiones/reglas", {
      ...(f.vendedor ? { vendedor_id: Number(f.vendedor) } : {}),
      pct_arranque: n[0], pct_mensual: n[1], fijo_mensual_cop: n[2], meses_mensual: n[3], vigente_desde: f.desde,
    }, { clave }));
    if (r) {
      setF(vacio());
      setClave(crypto.randomUUID());
      setHecho(true);
    }
  }

  return (
    <details className="bloque px-4 py-3">
      <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Nueva regla</summary>
      <form onSubmit={crear} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Vendedor" ayuda="Vacío = regla general, para quien no tenga una propia." className="sm:col-span-2">
          <select value={f.vendedor} onChange={pon("vendedor")} className="campo">
            <option value="">General</option>
            {vendedores.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="% del arranque" ayuda="De 0 a 100.">
          <input inputMode="decimal" value={f.arranque} onChange={pon("arranque")} className="campo num" placeholder="10" />
        </Campo>
        <Campo etiqueta="% de la mensualidad" ayuda="De 0 a 100.">
          <input inputMode="decimal" value={f.mensual} onChange={pon("mensual")} className="campo num" placeholder="5" />
        </Campo>
        <Campo etiqueta="Fijo al mes (COP)" ayuda="Sin puntos: 20000">
          <input inputMode="decimal" value={f.fijo} onChange={pon("fijo")} className="campo num" placeholder="0" />
        </Campo>
        <Campo etiqueta="Meses de mensualidad" ayuda="Cuántos meses paga el % y el fijo, de 0 a 36.">
          <input type="number" min={0} max={36} step={1} inputMode="numeric" value={f.meses} onChange={pon("meses")} className="campo num" placeholder="3" />
        </Campo>
        <Campo etiqueta="Vigente desde" className="sm:col-span-2">
          <input type="date" required value={f.desde} onChange={pon("desde")} className="campo" />
        </Campo>
        <p className="nota sm:col-span-2">Una regla nueva no cambia las comisiones ya pactadas.</p>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Guardando…" : "Crear regla"}</button>
          {hecho && <p role="status" className="text-[14px] text-[var(--ok)]">Regla creada.</p>}
          {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
        </div>
      </form>
    </details>
  );
}
