"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { MEDIDAS, medidaDe, PROCESOS_META, RECORDATORIOS } from "@/lib/crm/metas-reglas";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";

export type MetaEditable = { id: number; proceso: string; nombre: string; medida: string; unidad: string | null; objetivo: number; responsable_id: number | null; recordar_cada: number };

/** Crear o editar una meta. Todo se puede cambiar: qué se mide, cuánto, quién responde y cada cuánto se recuerda. */
export function FormularioMeta({ mes, equipo, yo, volver, meta }: { mes: string; equipo: { id: number; nombre: string }[]; yo: number; volver?: string; meta?: MetaEditable }) {
  const router = useRouter();
  const [f, setF] = useState({
    proceso: meta?.proceso ?? "ventas", medida: meta?.medida ?? "cierres", nombre: meta?.nombre ?? "", objetivo: meta ? String(meta.objetivo) : "",
    unidad: meta?.unidad ?? "", responsable: meta ? String(meta.responsable_id ?? "") : String(yo), recordar: String(meta?.recordar_cada ?? 7), repetir: "0",
  });
  const [clave] = useState(() => crypto.randomUUID());
  const [quitar, setQuitar] = useState(false);
  const { enviando, error, correr } = useAccion();
  const pon = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const medidas = MEDIDAS.filter((m) => !m.proceso || m.proceso === f.proceso);
  const medida = medidaDe(f.medida)!;
  // Si el responsable ya no está activo, se conserva en la lista.
  const responsables = meta?.responsable_id && !equipo.some((u) => u.id === meta.responsable_id) ? [...equipo, { id: meta.responsable_id, nombre: "Persona inactiva" }] : equipo;

  function cambiarProceso(e: React.ChangeEvent<HTMLSelectElement>) {
    const proceso = e.target.value;
    setF({ ...f, proceso, medida: MEDIDAS.find((m) => m.proceso === proceso)?.clave ?? "manual" });
  }
  async function guardar(ev: React.FormEvent) {
    ev.preventDefault();
    const cuerpo = {
      proceso: f.proceso, medida: f.medida, nombre: f.nombre, objetivo: f.objetivo, unidad: f.unidad || null,
      responsable_id: f.responsable ? Number(f.responsable) : null, recordar_cada: Number(f.recordar),
    };
    const r = await correr(() => (meta ? llamar("PATCH", `/metas/${meta.id}`, cuerpo) : llamar("POST", "/metas", { ...cuerpo, mes, repetir: Number(f.repetir) }, { clave })));
    if (r && volver) router.push(volver, { scroll: false });
  }

  return (
    <form onSubmit={guardar} className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="Meta" className="sm:col-span-2">
        <input required maxLength={120} value={f.nombre} onChange={pon("nombre")} placeholder="Cerrar 5 ventas" className="campo" />
      </Campo>
      <Campo etiqueta="Proceso"><select value={f.proceso} onChange={cambiarProceso} className="campo">{PROCESOS_META.map((p) => <option key={p.clave} value={p.clave}>{p.nombre}</option>)}</select></Campo>
      <Campo etiqueta="Qué se mide" ayuda={medida.porTarea ? "Cuenta las tareas terminadas del tablero." : f.medida === "manual" ? "Escribe lo que crezca en el mes: 500 seguidores nuevos." : "Sale solo de lo que registra el CRM."}>
        <select value={f.medida} onChange={pon("medida")} className="campo">{medidas.map((m) => <option key={m.clave} value={m.clave}>{m.nombre}</option>)}</select>
      </Campo>
      <Campo etiqueta={medida.sentido === "maximo" ? "No pasar de" : "Cuánto quieres lograr"}>
        <input required type="number" min={medida.sentido === "maximo" ? 0 : f.medida === "manual" ? 0.01 : 1} step={f.medida === "manual" ? "any" : 1} value={f.objetivo} onChange={pon("objetivo")} className="campo" />
      </Campo>
      {f.medida === "manual" && <Campo etiqueta="Unidad"><input maxLength={40} value={f.unidad} onChange={pon("unidad")} placeholder="seguidores nuevos" className="campo" /></Campo>}
      <Campo etiqueta="Responsable">
        <select value={f.responsable} onChange={pon("responsable")} className="campo">
          <option value="">Todo el equipo</option>
          {responsables.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Recordarme en Hoy"><select value={f.recordar} onChange={pon("recordar")} className="campo">{RECORDATORIOS.map((r) => <option key={r.dias} value={r.dias}>{r.nombre}</option>)}</select></Campo>
      {!meta && (
        <Campo etiqueta="Planear para" ayuda="Cada mes queda con su propia copia, que puedes ajustar.">
          <select value={f.repetir} onChange={pon("repetir")} className="campo">
            <option value="0">Solo este mes</option>
            <option value="2">Este mes y los 2 siguientes</option>
            <option value="5">Este mes y los 5 siguientes</option>
            <option value="11">Todo un año</option>
          </select>
        </Campo>
      )}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <button type="submit" disabled={enviando} className="boton-principal">{meta ? "Guardar meta" : "Crear meta"}</button>
        {volver && <button type="button" disabled={enviando} onClick={() => router.push(volver, { scroll: false })} className="boton-secundario">Cancelar</button>}
        {meta && !quitar && <button type="button" disabled={enviando} onClick={() => setQuitar(true)} className="boton-chico" data-tono="no">Quitar meta</button>}
        {meta && quitar && (
          <>
            <button type="button" disabled={enviando} onClick={() => correr(() => llamar("DELETE", `/metas/${meta.id}`))} className="boton-chico" data-tono="no">Sí, quitarla</button>
            <button type="button" disabled={enviando} onClick={() => setQuitar(false)} className="boton-chico">No</button>
            <span className="nota">Sus tareas abiertas quedan sin meta.</span>
          </>
        )}
      </div>
      {error && <p role="alert" className="text-[14px] text-[var(--peligro)] sm:col-span-2">{error}</p>}
    </form>
  );
}
