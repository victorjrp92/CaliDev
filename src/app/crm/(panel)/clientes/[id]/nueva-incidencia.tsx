"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";

const VACIA = { tipo: "incidencia", titulo: "", severidad: "media", detalle: "", asignada_a: "" };

/** Algo que falla, un pedido de soporte o un deploy que sale. El deploy queda registrado de una vez. */
export function NuevaIncidencia({ proyectoId, usuarios }: { proyectoId: number; usuarios: { id: number; nombre: string }[] }) {
  const [f, setF] = useState(VACIA);
  const [clave, setClave] = useState(() => crypto.randomUUID());
  const { enviando, error, correr } = useAccion();
  const pon = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const deploy = f.tipo === "deploy";

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    const c: Record<string, unknown> = { tipo: f.tipo, titulo: f.titulo };
    if (!deploy) c.severidad = f.severidad;
    if (f.detalle.trim()) c.detalle = f.detalle;
    if (f.asignada_a && !deploy) c.asignada_a = Number(f.asignada_a);
    const r = await correr(() => llamar("POST", `/proyectos/${proyectoId}/incidencias`, c, { clave }));
    if (r) { setF(VACIA); setClave(crypto.randomUUID()); }
  }

  return (
    <details className="bloque px-4 py-3">
      <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Registrar incidencia, soporte o deploy</summary>
      <form onSubmit={crear} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Qué es">
          <select value={f.tipo} onChange={pon("tipo")} className="campo">
            <option value="incidencia">Incidencia: algo falla</option>
            <option value="soporte">Soporte: el cliente pide ayuda</option>
            <option value="deploy">Deploy: salió una versión</option>
          </select>
        </Campo>
        {!deploy && (
          <Campo etiqueta="Severidad">
            <select value={f.severidad} onChange={pon("severidad")} className="campo">
              <option value="alta">Alta: no pueden trabajar</option>
              <option value="media">Media</option>
              <option value="baja">Baja</option>
            </select>
          </Campo>
        )}
        <Campo etiqueta={deploy ? "Qué salió" : "Título"} className="sm:col-span-2"><input required maxLength={200} value={f.titulo} onChange={pon("titulo")} className="campo" /></Campo>
        <Campo etiqueta="Detalle" className="sm:col-span-2"><textarea rows={3} maxLength={5000} value={f.detalle} onChange={pon("detalle")} className="campo" /></Campo>
        {!deploy && (
          <Campo etiqueta="A cargo de">
            <select value={f.asignada_a} onChange={pon("asignada_a")} className="campo">
              <option value="">— Nadie —</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
            </select>
          </Campo>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Guardando…" : deploy ? "Registrar deploy" : "Abrir incidencia"}</button>
          {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
        </div>
      </form>
    </details>
  );
}
