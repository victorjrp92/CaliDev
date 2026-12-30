"use client";

import { useState } from "react";
import { paraInputFecha } from "@/lib/crm/formato";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";

type Estado = { vendedor: string; hasta1: string; pct1: string; hasta2: string; pct2: string; pct3: string; meta: string; premio: string; mensual: string; fijo: string; meses: string; desde: string };

/** Arranca con lo que Victor aprobó el 28-dic-2026: 40/20/15 y 10 % de las mensualidades a los 30 millones. */
const vacio = (): Estado => ({ vendedor: "", hasta1: "5", pct1: "40", hasta2: "15", pct2: "20", pct3: "15", meta: "30000000", premio: "10", mensual: "", fijo: "", meses: "", desde: paraInputFecha(new Date()) });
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
    const n = [f.pct1, f.hasta1, f.pct2, f.hasta2, f.pct3, f.meta, f.premio, f.mensual, f.fijo, f.meses].map(numero);
    if (n.some((x) => !Number.isFinite(x) || x < 0)) return setError("Los números van sin puntos de miles y no pueden ser negativos.");
    const r = await correr(() => llamar("POST", "/comisiones/reglas", {
      ...(f.vendedor ? { vendedor_id: Number(f.vendedor) } : {}),
      tramos: [{ hasta: n[1], pct: n[0] }, { hasta: n[3], pct: n[2] }, { hasta: null, pct: n[4] }],
      ...(n[5] || n[6] ? { meta_cop: n[5], pct_premio: n[6] } : {}),
      pct_mensual: n[7], fijo_mensual_cop: n[8], meses_mensual: n[9], vigente_desde: f.desde,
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
        <Campo etiqueta="% del arranque al empezar">
          <input inputMode="decimal" value={f.pct1} onChange={pon("pct1")} className="campo num" />
        </Campo>
        <Campo etiqueta="Hasta la venta N.º">
          <input inputMode="numeric" value={f.hasta1} onChange={pon("hasta1")} className="campo num" />
        </Campo>
        <Campo etiqueta="Después, % del arranque">
          <input inputMode="decimal" value={f.pct2} onChange={pon("pct2")} className="campo num" />
        </Campo>
        <Campo etiqueta="Hasta la venta N.º">
          <input inputMode="numeric" value={f.hasta2} onChange={pon("hasta2")} className="campo num" />
        </Campo>
        <Campo etiqueta="De ahí en adelante, % del arranque" className="sm:col-span-2">
          <input inputMode="decimal" value={f.pct3} onChange={pon("pct3")} className="campo num" />
        </Campo>
        <Campo etiqueta="Meta para el premio (COP)" ayuda="Lo que tienen que haber pagado sus clientes. Vacía = sin premio.">
          <input inputMode="numeric" value={f.meta} onChange={pon("meta")} className="campo num" />
        </Campo>
        <Campo etiqueta="Premio: % de las mensualidades" ayuda="De los pagos que entren después de llegar a la meta.">
          <input inputMode="decimal" value={f.premio} onChange={pon("premio")} className="campo num" />
        </Campo>
        <details className="sm:col-span-2">
          <summary className="nota cursor-pointer select-none">Mensualidad desde la primera venta (opcional)</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="% de la mensualidad" ayuda="De 0 a 100.">
              <input inputMode="decimal" value={f.mensual} onChange={pon("mensual")} className="campo num" placeholder="0" />
            </Campo>
            <Campo etiqueta="Fijo al mes (COP)" ayuda="Sin puntos: 20000">
              <input inputMode="decimal" value={f.fijo} onChange={pon("fijo")} className="campo num" placeholder="0" />
            </Campo>
            <Campo etiqueta="Meses de mensualidad" ayuda="Cuántos meses paga el % y el fijo, de 0 a 36.">
              <input type="number" min={0} max={36} step={1} inputMode="numeric" value={f.meses} onChange={pon("meses")} className="campo num" placeholder="0" />
            </Campo>
          </div>
        </details>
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
