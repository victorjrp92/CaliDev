"use client";

import { useId } from "react";
import { CATEGORIAS_INGRESO, METODOS_INGRESO, NOMBRE_METODO_INGRESO } from "@/lib/crm/categorias-finanzas";
import { MONEDAS } from "@/lib/crm/dinero";
import { paraInputFecha } from "@/lib/crm/formato";
import { Campo } from "../../campo";
import type { FormIngreso } from "./formulario-ingreso";

/** Los campos de un ingreso, iguales al registrar y al editar. */
export function CamposIngreso({ f, pon, empresas }: {
  f: FormIngreso;
  pon: (k: keyof FormIngreso) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  empresas: { id: number; nombre: string }[];
}) {
  const lista = useId();
  return (
    <>
      <Campo etiqueta="De quién"><input required maxLength={200} value={f.fuente} onChange={pon("fuente")} className="campo" placeholder="Nombre de quien paga" /></Campo>
      <Campo etiqueta="Concepto"><input required maxLength={300} value={f.concepto} onChange={pon("concepto")} className="campo" placeholder="Desarrollo del módulo de reportes" /></Campo>
      <Campo etiqueta="Categoría" ayuda="Elige una sugerida o escribe otra.">
        <input required maxLength={80} list={lista} value={f.categoria} onChange={pon("categoria")} className="campo" />
        <datalist id={lista}>{CATEGORIAS_INGRESO.map((c) => <option key={c} value={c} />)}</datalist>
      </Campo>
      <Campo etiqueta="Valor"><input required inputMode="decimal" value={f.valor} onChange={pon("valor")} className="campo num" /></Campo>
      <Campo etiqueta="Moneda">
        <select value={f.moneda} onChange={pon("moneda")} className="campo">{MONEDAS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
      </Campo>
      <Campo etiqueta="Fecha" ayuda="Vacía = hoy. Un ingreso no puede ser futuro."><input type="date" max={paraInputFecha(new Date())} value={f.fecha} onChange={pon("fecha")} className="campo" /></Campo>
      <Campo etiqueta="Medio (opcional)">
        <select value={f.metodo} onChange={pon("metodo")} className="campo">
          <option value="">Sin indicar</option>
          {METODOS_INGRESO.map((m) => <option key={m} value={m}>{NOMBRE_METODO_INGRESO[m]}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Cliente (opcional)" ayuda="Si viene de un cliente, queda ligado a él.">
        <select value={f.empresa} onChange={pon("empresa")} className="campo">
          <option value="">Ninguno</option>
          {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Nota (opcional)" className="sm:col-span-2"><input maxLength={1000} value={f.notas} onChange={pon("notas")} className="campo" /></Campo>
    </>
  );
}
