"use client";

import { useId } from "react";
import Link from "@/app/crm/(panel)/enlace";
import { CATEGORIAS_GASTO, METODOS_PAGO, NOMBRE_METODO_PAGO, NOMBRE_TIPO_GASTO, TIPOS_GASTO, type TipoGasto } from "@/lib/crm/categorias-finanzas";
import { MONEDAS } from "@/lib/crm/dinero";
import { paraInputFecha } from "@/lib/crm/formato";
import { Campo } from "../../campo";
import type { FormGasto } from "./formulario-gasto";

/** Los campos de un gasto, iguales al registrar y al editar. `ayudaFijo` muestra el aviso de los gastos que se repiten. */
export function CamposGasto({ f, pon, empresas, ayudaFijo = false }: {
  f: FormGasto;
  pon: (k: keyof FormGasto) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  empresas: { id: number; nombre: string }[];
  ayudaFijo?: boolean;
}) {
  const lista = useId();
  return (
    <>
      <Campo etiqueta="Proveedor"><input required maxLength={200} value={f.proveedor} onChange={pon("proveedor")} className="campo" placeholder="Vercel" /></Campo>
      <Campo etiqueta="Concepto"><input required maxLength={300} value={f.concepto} onChange={pon("concepto")} className="campo" placeholder="Hosting de noviembre" /></Campo>
      <Campo etiqueta="Tipo" ayuda={ayudaFijo && f.tipo === "fijo" ? undefined : "Fijo es lo que se paga siempre; variable, lo que cambia o es de una vez."}>
        <select value={f.tipo} onChange={pon("tipo")} className="campo">{TIPOS_GASTO.map((t: TipoGasto) => <option key={t} value={t}>{NOMBRE_TIPO_GASTO[t]}</option>)}</select>
        {ayudaFijo && f.tipo === "fijo" && (
          <span className="text-[12.5px] text-[var(--texto-2)]">¿Se repite cada mes? Regístralo en <Link href="/crm/finanzas/gastos?vista=fijos" className="font-semibold">Fijos y suscripciones</Link> y se apunta solo.</span>
        )}
      </Campo>
      <Campo etiqueta="Categoría" ayuda="Elige una sugerida o escribe otra.">
        <input required maxLength={80} list={lista} value={f.categoria} onChange={pon("categoria")} className="campo" />
        <datalist id={lista}>{CATEGORIAS_GASTO[f.tipo].map((c) => <option key={c} value={c} />)}</datalist>
      </Campo>
      <Campo etiqueta="Valor"><input required inputMode="decimal" value={f.valor} onChange={pon("valor")} className="campo num" /></Campo>
      <Campo etiqueta="Moneda">
        <select value={f.moneda} onChange={pon("moneda")} className="campo">{MONEDAS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
      </Campo>
      <Campo etiqueta="Medio de pago (opcional)">
        <select value={f.metodo} onChange={pon("metodo")} className="campo">
          <option value="">Sin indicar</option>
          {METODOS_PAGO.map((m) => <option key={m} value={m}>{NOMBRE_METODO_PAGO[m]}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Cliente (opcional)" ayuda="Imputa el gasto a un cliente para su margen.">
        <select value={f.empresa} onChange={pon("empresa")} className="campo">
          <option value="">Ninguno: gasto general</option>
          {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Fecha" ayuda="Vacía = hoy. Un gasto no puede ser futuro."><input type="date" max={paraInputFecha(new Date())} value={f.fecha} onChange={pon("fecha")} className="campo" /></Campo>
      <Campo etiqueta="Nota (opcional)"><input maxLength={1000} value={f.notas} onChange={pon("notas")} className="campo" /></Campo>
    </>
  );
}
