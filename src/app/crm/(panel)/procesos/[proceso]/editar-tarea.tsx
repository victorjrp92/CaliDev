"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";

type Datos = { titulo: string; detalle: string; asignada: string; vence: string; meta: string };

/** Los datos de la tarea, editables ahí mismo. Descartar la saca del tablero y pide confirmar. */
export function EditarTarea({ id, inicial, equipo, metas, abierta, cerrar }: { id: number; inicial: Datos; equipo: { id: number; nombre: string }[]; metas: { id: number; nombre: string }[]; abierta: boolean; cerrar: string }) {
  const router = useRouter();
  const [f, setF] = useState(inicial);
  const [confirmar, setConfirmar] = useState(false);
  const { enviando, error, correr } = useAccion();
  const pon = (k: keyof Datos) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const cambio = (Object.keys(f) as (keyof Datos)[]).some((k) => f[k] !== inicial[k]);

  function guardar(ev: React.FormEvent) {
    ev.preventDefault();
    // La fecha solo se manda si cambió: así no se pisa la hora que traiga.
    const cuerpo = { accion: "editar", titulo: f.titulo, detalle: f.detalle || null, asignada_a: f.asignada ? Number(f.asignada) : null, meta_id: f.meta ? Number(f.meta) : null, ...(f.vence !== inicial.vence ? { vence_at: f.vence || null } : {}) };
    return correr(() => llamar("PATCH", `/tareas/${id}`, cuerpo));
  }
  async function descartar() {
    if (await correr(() => llamar("PATCH", `/tareas/${id}`, { accion: "cancelada" }))) router.push(cerrar, { scroll: false });
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <h3 className="subgrupo !p-0">Datos</h3>
      <Campo etiqueta="Qué hay que hacer"><input required maxLength={300} value={f.titulo} onChange={pon("titulo")} className="campo" /></Campo>
      <Campo etiqueta="Detalle"><textarea rows={4} maxLength={5000} value={f.detalle} onChange={pon("detalle")} className="campo" /></Campo>
      <Campo etiqueta="A cargo de">
        <select value={f.asignada} onChange={pon("asignada")} className="campo">
          <option value="">Sin asignar</option>
          {equipo.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Meta del mes">
        <select value={f.meta} onChange={pon("meta")} className="campo">
          <option value="">Sin meta</option>
          {metas.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Vence"><input type="date" value={f.vence} onChange={pon("vence")} className="campo" /></Campo>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={enviando || !cambio} className="boton-principal">Guardar cambios</button>
        {abierta && !confirmar && <button type="button" disabled={enviando} onClick={() => setConfirmar(true)} className="boton-chico" data-tono="no">Descartar tarea</button>}
        {confirmar && (
          <>
            <button type="button" disabled={enviando} onClick={descartar} className="boton-chico" data-tono="no">Sí, descartar</button>
            <button type="button" disabled={enviando} onClick={() => setConfirmar(false)} className="boton-chico">No</button>
          </>
        )}
      </div>
      {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
    </form>
  );
}
