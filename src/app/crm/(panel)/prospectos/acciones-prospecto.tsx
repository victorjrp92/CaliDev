"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";
import { CopiarMensaje } from "../ventas/copiar-mensaje";

type Props = { id: number; estado: "listo" | "contactado"; correo: string; telefono: string | null; asunto: string; carta: string | null; firma: string; puedeEscribir: boolean; loLleva: boolean; aprobado: boolean; puedeAprobar: boolean };

/** El correo que toca y qué pasó con él. Si no lo lleva el sistema, abre el buzón de quien está mirando con todo puesto. */
export function AccionesProspecto({ id, estado, correo, telefono, asunto: inicial, carta, firma, puedeEscribir, loLleva, aprobado, puedeAprobar }: Props) {
  const [editando, setEditando] = useState(false);
  const [asunto, setAsunto] = useState(inicial);
  const [cuerpo, setCuerpo] = useState(carta ?? "");
  const { enviando, error, correr } = useAccion();
  const accion = (cual: string) => correr(() => llamar("POST", `/prospectos/${id}/${cual}`, {}, { clave: crypto.randomUUID() }));
  const completo = `${cuerpo}\n\n${firma}`;

  async function guardar() {
    if (await correr(() => llamar("PATCH", `/prospectos/${id}`, { asunto: asunto.trim(), cuerpo: cuerpo.trim() }))) setEditando(false);
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 border-t border-[var(--linea)] pt-3">
      <p className="nota break-words">Para {correo}{telefono && <> · Tel. <a href={`tel:${telefono}`} className="underline-offset-4 hover:underline">{telefono}</a></>}</p>
      {carta && (editando ? (
        <div className="grid gap-3">
          <Campo etiqueta="Asunto"><input maxLength={120} value={asunto} onChange={(e) => setAsunto(e.target.value)} className="campo" /></Campo>
          <Campo etiqueta="Texto"><textarea rows={12} maxLength={4000} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} className="campo" /></Campo>
        </div>
      ) : (
        <div className="min-w-0 max-w-[68ch]">
          <p className="fuerte break-words">{asunto}</p>
          <p className="mt-2 whitespace-pre-wrap break-words text-[14px] leading-relaxed">{completo}</p>
        </div>
      ))}
      {puedeEscribir && (
        <div className="flex flex-wrap items-center gap-2">
          {editando ? (
            <>
              <button type="button" disabled={enviando || !asunto.trim() || !cuerpo.trim()} onClick={guardar} className="boton-chico" data-tono="si">{enviando ? "Guardando…" : "Guardar"}</button>
              <button type="button" disabled={enviando} onClick={() => { setAsunto(inicial); setCuerpo(carta ?? ""); setEditando(false); }} className="boton-chico">Cancelar</button>
            </>
          ) : (
            <>
              {carta && loLleva && !aprobado && puedeAprobar && <button type="button" disabled={enviando} onClick={() => accion("aprobar")} className="boton">Aprobar envío</button>}
              {carta && loLleva && aprobado && <span className="pill pill-ok">Aprobado, sale en su turno</span>}
              {carta && !loLleva && <a href={`mailto:${correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(completo.replace(/\n/g, "\r\n"))}`} className="boton">Abrir en mi correo</a>}
              {carta && !loLleva && <CopiarMensaje texto={completo} clase="boton-chico" />}
              {carta && !loLleva && <button type="button" disabled={enviando} onClick={() => accion("enviado")} className="boton-chico">Ya lo envié</button>}
              {estado === "contactado" && <button type="button" disabled={enviando} onClick={() => accion("respondio")} className="boton-chico" data-tono={carta ? undefined : "si"}>Respondió</button>}
              {estado === "listo" && <button type="button" disabled={enviando} onClick={() => setEditando(true)} className="boton-chico">Editar</button>}
              <button type="button" disabled={enviando} onClick={() => accion("descartar")} className="boton-chico" data-tono="no">Descartar</button>
            </>
          )}
        </div>
      )}
      {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
