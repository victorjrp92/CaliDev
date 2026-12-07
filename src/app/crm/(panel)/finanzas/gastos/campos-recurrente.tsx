"use client";

import { useId } from "react";
import { CATEGORIAS_GASTO, CLASES_RECURRENTE, FRECUENCIAS, METODOS_PAGO, NOMBRE_CLASE, NOMBRE_FRECUENCIA, NOMBRE_METODO_PAGO } from "@/lib/crm/categorias-finanzas";
import { MONEDAS } from "@/lib/crm/dinero";
import { Campo } from "../../campo";
import type { FormRecurrente } from "./formulario-recurrente";

const CATEGORIAS = [...CATEGORIAS_GASTO.fijo, "IA y APIs por uso"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Los campos de un fijo o suscripción, iguales al crear y al editar. */
export function CamposRecurrente({ f, pon, empresas }: {
  f: FormRecurrente;
  pon: (k: keyof FormRecurrente) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  empresas: { id: number; nombre: string }[];
}) {
  const lista = useId();
  return (
    <>
      <Campo etiqueta="Qué es">
        <select value={f.clase} onChange={pon("clase")} className="campo">{CLASES_RECURRENTE.map((c) => <option key={c} value={c}>{NOMBRE_CLASE[c]}</option>)}</select>
      </Campo>
      <Campo etiqueta="Proveedor"><input required maxLength={200} value={f.proveedor} onChange={pon("proveedor")} className="campo" placeholder="Vercel" /></Campo>
      <Campo etiqueta="Concepto"><input required maxLength={300} value={f.concepto} onChange={pon("concepto")} className="campo" placeholder="Plan Pro" /></Campo>
      <Campo etiqueta="Categoría" ayuda="Elige una sugerida o escribe otra.">
        <input required maxLength={80} list={lista} value={f.categoria} onChange={pon("categoria")} className="campo" />
        <datalist id={lista}>{CATEGORIAS.map((c) => <option key={c} value={c} />)}</datalist>
      </Campo>
      <Campo etiqueta="Valor"><input required inputMode="decimal" value={f.valor} onChange={pon("valor")} className="campo num" /></Campo>
      <Campo etiqueta="Moneda">
        <select value={f.moneda} onChange={pon("moneda")} className="campo">{MONEDAS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
      </Campo>
      <Campo etiqueta="Frecuencia">
        <select value={f.frecuencia} onChange={pon("frecuencia")} className="campo">{FRECUENCIAS.map((x) => <option key={x} value={x}>{NOMBRE_FRECUENCIA[x]}</option>)}</select>
      </Campo>
      <Campo etiqueta="Día del cargo" ayuda="En un mes más corto, el último día.">
        <input required type="number" min={1} max={31} inputMode="numeric" value={f.dia} onChange={pon("dia")} className="campo num" />
      </Campo>
      {f.frecuencia === "anual" && (
        <Campo etiqueta="Mes del cargo">
          <select value={f.mes} onChange={pon("mes")} className="campo">{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        </Campo>
      )}
      <Campo etiqueta="Primer cargo desde" ayuda="Si su día de este mes ya pasó, se apunta ya.">
        <input required type="month" value={f.inicio} onChange={pon("inicio")} className="campo" />
      </Campo>
      <Campo etiqueta="Termina (opcional)" ayuda="Para lo que tiene plazo: un crédito, un contrato a 12 meses.">
        <input type="date" value={f.fin} onChange={pon("fin")} className="campo" />
      </Campo>
      <Campo etiqueta="Medio de pago (opcional)">
        <select value={f.metodo} onChange={pon("metodo")} className="campo">
          <option value="">Sin indicar</option>
          {METODOS_PAGO.map((m) => <option key={m} value={m}>{NOMBRE_METODO_PAGO[m]}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Cliente (opcional)" ayuda="Imputa el cargo a un cliente para su margen.">
        <select value={f.empresa} onChange={pon("empresa")} className="campo">
          <option value="">Ninguno: gasto general</option>
          {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Nota (opcional)"><input maxLength={1000} value={f.notas} onChange={pon("notas")} className="campo" /></Campo>
    </>
  );
}
