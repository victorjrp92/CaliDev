"use client";

import Link from "@/app/crm/(panel)/enlace";
import { useState } from "react";
import type { Borrador } from "@/lib/crm/borradores";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";

const recortar = (t: string, max = 200) => (t.length > max ? `${t.slice(0, max).trimEnd()}…` : t);

/** Un borrador: quién es, qué dice, y enviarlo tal cual, editarlo antes o descartarlo. */
export function FilaBorrador({ b, puedeEnviar, puedeDescartar }: { b: Borrador; puedeEnviar: boolean; puedeDescartar: boolean }) {
  const [editando, setEditando] = useState(false);
  const [asunto, setAsunto] = useState(b.asunto);
  const [cuerpo, setCuerpo] = useState(b.cuerpo);
  const { enviando, error, correr } = useAccion();

  const enviar = () => correr(() => llamar("POST", `/borradores/${b.id}/enviar`, editando ? { asunto: asunto.trim(), cuerpo: cuerpo.trim() } : {}, { clave: crypto.randomUUID() }));
  const descartar = () => correr(() => llamar("POST", `/borradores/${b.id}/descartar`, {}, { clave: crypto.randomUUID() }));

  return (
    <div className="flex min-w-0 flex-col gap-2 border-t border-[var(--linea)] px-[18px] py-3">
      <div className="min-w-0">
        <p className="fuerte break-words">
          {b.persona}{b.empresa ? ` · ${b.empresa}` : ""}
          {b.oportunidad_id && <> · <Link href={`/crm/ventas/${b.oportunidad_id}`} className="font-medium text-[var(--acento-texto)] underline-offset-4 hover:underline">{b.oportunidad ?? "Ver oportunidad"}</Link></>}
        </p>
        {!editando && (
          <>
            <p className="mt-1 break-words text-[14px] font-medium">{b.asunto}</p>
            <p className="nota mt-0.5 whitespace-pre-wrap break-words">{recortar(b.cuerpo)}</p>
          </>
        )}
      </div>
      {editando && (
        <div className="grid gap-3">
          <Campo etiqueta="Asunto"><input maxLength={200} value={asunto} onChange={(e) => setAsunto(e.target.value)} className="campo" /></Campo>
          <Campo etiqueta="Texto"><textarea rows={6} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} className="campo" /></Campo>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {puedeEnviar && <button type="button" disabled={enviando || (editando && (!asunto.trim() || !cuerpo.trim()))} onClick={enviar} className="boton-chico" data-tono="si">{enviando ? "Enviando…" : "Enviar"}</button>}
        {puedeEnviar && <button type="button" disabled={enviando} onClick={() => setEditando(!editando)} className="boton-chico">{editando ? "Cancelar edición" : "Editar antes de enviar"}</button>}
        {puedeDescartar && <button type="button" disabled={enviando} onClick={descartar} className="boton-chico" data-tono="no">Descartar</button>}
      </div>
      {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
