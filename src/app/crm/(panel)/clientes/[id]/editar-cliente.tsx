"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";

type Valores = { nombre: string; estado: string; responsable_id: string; instancia_url: string; notas: string };
const ESTADOS = [["arranque", "En arranque"], ["activo", "Activo"], ["pausado", "Pausado"], ["cerrado", "Cerrado"]] as const;

/** Nombre, estado, responsable, dirección del sistema y notas. Solo se manda lo que cambió. */
export function EditarCliente({ id, inicial, usuarios }: { id: number; inicial: Valores; usuarios: { id: number; nombre: string }[] }) {
  const [f, setF] = useState(inicial);
  const { enviando, error, correr } = useAccion();
  const pon = (k: keyof Valores) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function guardar(ev: React.FormEvent) {
    ev.preventDefault();
    const c: Record<string, unknown> = {};
    for (const k of ["nombre", "estado", "instancia_url", "notas"] as const) if (f[k] !== inicial[k]) c[k] = f[k].trim() ? f[k] : null;
    if (f.responsable_id !== inicial.responsable_id) c.responsable_id = f.responsable_id ? Number(f.responsable_id) : null;
    if (!Object.keys(c).length) return;
    await correr(() => llamar("PATCH", `/proyectos/${id}`, c, { clave: crypto.randomUUID() }));
  }

  return (
    <form onSubmit={guardar} className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="Nombre" className="sm:col-span-2"><input required maxLength={200} value={f.nombre} onChange={pon("nombre")} className="campo" /></Campo>
      <Campo etiqueta="Estado">
        <select value={f.estado} onChange={pon("estado")} className="campo">
          {ESTADOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Responsable">
        <select value={f.responsable_id} onChange={pon("responsable_id")} className="campo">
          <option value="">— Nadie —</option>
          {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Dirección de su sistema" ayuda="Con https://" className="sm:col-span-2"><input type="url" inputMode="url" maxLength={500} value={f.instancia_url} onChange={pon("instancia_url")} placeholder="https://" className="campo" /></Campo>
      <Campo etiqueta="Notas" className="sm:col-span-2"><textarea rows={4} maxLength={5000} value={f.notas} onChange={pon("notas")} className="campo" /></Campo>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={enviando} className="boton-secundario">{enviando ? "Guardando…" : "Guardar cambios"}</button>
        {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
      </div>
    </form>
  );
}
