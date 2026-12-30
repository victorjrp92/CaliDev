"use client";

import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

type Props = { id: number; yo: number; responsableId: number | null; equipo: { id: number; nombre: string }[]; atiendeAgente: boolean; tieneAgente: boolean; espera: boolean };

/** Tomar o repartir la conversación, callar o devolver al asistente, y quitarla de las que esperan. */
export function AccionesConversacion({ id, yo, responsableId, equipo, atiendeAgente, tieneAgente, espera }: Props) {
  const { enviando, error, correr } = useAccion();
  const hacer = (cuerpo: Record<string, unknown>) => correr(() => llamar("PATCH", `/conversaciones/${id}`, cuerpo, { clave: crypto.randomUUID() }));
  const boton = (texto: string, cuerpo: Record<string, unknown>) => <button type="button" disabled={enviando} onClick={() => hacer(cuerpo)} className="boton-secundario boton-chico">{texto}</button>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {responsableId === null && boton("Tomarla", { accion: "asignar", responsable_id: yo })}
      {equipo.length > 0 && (
        <label className="inline-flex items-center gap-2">
          <span className="nota">De</span>
          <select className="campo w-auto" disabled={enviando} value={responsableId ?? ""} onChange={(e) => hacer({ accion: "asignar", responsable_id: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Nadie</option>
            {equipo.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </label>
      )}
      {tieneAgente && (atiendeAgente ? boton("Callar al asistente aquí", { accion: "pausar" }) : boton("Devolver al asistente", { accion: "devolver" }))}
      {espera && boton("No hace falta responder", { accion: "cerrar" })}
      {error && <p role="alert" className="min-w-0 basis-full break-words text-[14px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
