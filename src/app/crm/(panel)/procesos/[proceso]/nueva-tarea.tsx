"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";

/** Tarea nueva en este proceso. Queda a mi cargo si no elijo a otra persona. */
export function NuevaTarea({ area, ejemplo, etapas, equipo, metas, metaInicial, yo, volver }: {
  area: string; ejemplo: string; etapas: { clave: string; nombre: string }[]; equipo: { id: number; nombre: string }[]; metas: { id: number; nombre: string }[]; metaInicial: string; yo: number; volver: string;
}) {
  const router = useRouter();
  const [f, setF] = useState({ titulo: "", detalle: "", etapa: etapas[0].clave, asignada: String(yo), vence: "", meta: metaInicial });
  const [clave] = useState(() => crypto.randomUUID());
  const { enviando, error, correr } = useAccion();
  const pon = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    const cuerpo = { titulo: f.titulo, detalle: f.detalle || null, area, etapa: f.etapa, asignada_a: f.asignada ? Number(f.asignada) : null, vence_at: f.vence || null, meta_id: f.meta ? Number(f.meta) : null };
    if (await correr(() => llamar("POST", "/tareas", cuerpo, { clave }))) router.push(volver, { scroll: false });
  }

  return (
    <form onSubmit={crear} className="bloque grid gap-4 p-4 sm:grid-cols-3">
      <Campo etiqueta="Qué hay que hacer" className="sm:col-span-3">
        <input required autoFocus maxLength={300} value={f.titulo} onChange={pon("titulo")} placeholder={ejemplo} className="campo" />
      </Campo>
      <Campo etiqueta="Etapa">
        <select value={f.etapa} onChange={pon("etapa")} className="campo">{etapas.map((e) => <option key={e.clave} value={e.clave}>{e.nombre}</option>)}</select>
      </Campo>
      <Campo etiqueta="A cargo de">
        <select value={f.asignada} onChange={pon("asignada")} className="campo">
          <option value="">Sin asignar</option>
          {equipo.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Vence (opcional)"><input type="date" value={f.vence} onChange={pon("vence")} className="campo" /></Campo>
      <Campo etiqueta="Meta del mes" className="sm:col-span-3" ayuda={metas.length ? undefined : "Aún no hay metas: créalas en Procesos, Metas."}>
        <select value={f.meta} onChange={pon("meta")} className="campo">
          <option value="">Sin meta</option>
          {metas.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Detalle (opcional)" className="sm:col-span-3">
        <textarea rows={2} maxLength={5000} value={f.detalle} onChange={pon("detalle")} className="campo" />
      </Campo>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Creando…" : "Crear tarea"}</button>
        <button type="button" disabled={enviando} onClick={() => router.push(volver, { scroll: false })} className="boton-secundario">Cancelar</button>
        {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
      </div>
    </form>
  );
}
