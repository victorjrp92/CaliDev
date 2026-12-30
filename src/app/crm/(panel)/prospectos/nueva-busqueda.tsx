"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";

/** Le dice al agente qué empresas buscar y en qué ciudad. */
export function NuevaBusqueda({ productos, ciudades }: { productos: { clave: string; nombre: string }[]; ciudades: string[] }) {
  const [producto, setProducto] = useState(productos[0]?.clave ?? "");
  const [que, setQue] = useState("");
  const [ciudad, setCiudad] = useState(ciudades[0] ?? "");
  const { enviando, error, correr } = useAccion();

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    if (await correr(() => llamar("POST", "/busquedas", { producto, que: que.trim(), ciudad }, { clave: crypto.randomUUID() }))) setQue("");
  }

  return (
    <form onSubmit={crear} className="bloque grid gap-4 px-[18px] py-4 sm:grid-cols-3" aria-label="Nueva búsqueda">
      <h2 className="titulo-2 sm:col-span-3">Nueva búsqueda</h2>
      <Campo etiqueta="Qué empresas" ayuda="Como lo escribirías en Google Maps.">
        <input required maxLength={80} value={que} onChange={(e) => setQue(e.target.value)} placeholder="limpieza de oficinas" className="campo" />
      </Campo>
      <Campo etiqueta="Ciudad">
        <select value={ciudad} onChange={(e) => setCiudad(e.target.value)} className="campo">{ciudades.map((c) => <option key={c}>{c}</option>)}</select>
      </Campo>
      <Campo etiqueta="Qué les ofrecemos">
        <select value={producto} onChange={(e) => setProducto(e.target.value)} className="campo">{productos.map((p) => <option key={p.clave} value={p.clave}>{p.nombre}</option>)}</select>
      </Campo>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button type="submit" disabled={enviando || !que.trim()} className="boton-secundario">{enviando ? "Guardando…" : "Agregar búsqueda"}</button>
        {error && <p role="alert" className="min-w-0 break-words text-[14px] text-[var(--peligro)]">{error}</p>}
      </div>
    </form>
  );
}
