"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";

/** Dos o tres líneas para los clientes de un producto (o de todos). Queda en borrador hasta que Victor la aprueba. */
export function NuevaNovedad({ productos }: { productos: { id: number; nombre: string }[] }) {
  const [titulo, setTitulo] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [producto, setProducto] = useState("");
  const { enviando, error, setError, correr } = useAccion();

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    if (!titulo.trim() || !cuerpo.trim()) return setError("Faltan el título y el texto.");
    const r = await correr(() => llamar("POST", "/novedades", { titulo: titulo.trim(), cuerpo: cuerpo.trim(), ...(producto ? { producto_id: Number(producto) } : {}) }, { clave: crypto.randomUUID() }));
    if (r) {
      setTitulo("");
      setCuerpo("");
      setProducto("");
    }
  }

  return (
    <form onSubmit={crear} className="bloque grid gap-4 px-[18px] py-4 sm:grid-cols-2" aria-label="Nueva novedad">
      <h2 className="titulo-2 sm:col-span-2">Nueva novedad</h2>
      <Campo etiqueta="Título">
        <input required maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} className="campo" />
      </Campo>
      <Campo etiqueta="Producto">
        <select value={producto} onChange={(e) => setProducto(e.target.value)} className="campo">
          <option value="">Todos los clientes</option>
          {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Texto" ayuda="Dos o tres líneas. Victor la aprueba antes de que salga." className="sm:col-span-2">
        <textarea required rows={3} maxLength={2000} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} className="campo" />
      </Campo>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={enviando} className="boton-secundario">{enviando ? "Guardando…" : "Crear novedad"}</button>
        {error && <p role="alert" className="min-w-0 break-words text-[14px] text-[var(--peligro)]">{error}</p>}
      </div>
    </form>
  );
}
