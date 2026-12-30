"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import type { Categoria, Plantilla } from "@/lib/crm/mensajes";
import { rellenar } from "@/lib/crm/plantilla-texto";
import { useRefrescar } from "@/lib/crm/refresco";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";

export type Destinatario = { id: number; nombre: string; empresa: string | null; bajaComercial: boolean; bajaServicio: boolean };
export type Respuesta = { hilo: string; asunto: string; categoria: Categoria };

/** Redactor 1:1. Al elegir plantilla, asunto y texto se llenan ya con los datos de la persona; lo que se ve es lo que sale. */
export function EscribirCorreo({ persona, oportunidadId, plantillas, vendedor, respuesta, alTerminar }: {
  persona: Destinatario;
  oportunidadId: number | null;
  plantillas: Plantilla[];
  vendedor: string;
  respuesta: Respuesta | null;
  alTerminar: () => void;
}) {
  const refrescar = useRefrescar();
  const tipos: { valor: Categoria; etiqueta: string }[] = [
    ...(persona.bajaComercial ? [] : [{ valor: "comercial" as const, etiqueta: "Venta" }]),
    ...(persona.bajaServicio ? [] : [{ valor: "servicio" as const, etiqueta: "Servicio" }]),
  ];
  const inicial = respuesta && tipos.some((t) => t.valor === respuesta.categoria) ? respuesta.categoria : tipos[0].valor;
  const [categoria, setCategoria] = useState<Categoria>(inicial);
  const [plantillaId, setPlantillaId] = useState("");
  const [asunto, setAsunto] = useState(respuesta?.asunto ?? "");
  const [cuerpo, setCuerpo] = useState("");
  const { enviando, error, setError, correr } = useAccion();
  const delTipo = plantillas.filter((p) => p.categoria === categoria);

  function elegirTipo(c: Categoria) {
    setCategoria(c);
    setPlantillaId("");
  }

  function elegirPlantilla(id: string) {
    setPlantillaId(id);
    const p = delTipo.find((x) => String(x.id) === id);
    if (!p) return;
    const datos = { nombre: persona.nombre, empresa: persona.empresa, vendedor };
    // En una respuesta el asunto es «Re: …»: la plantilla pone el texto, no cambia a qué se responde.
    if (!respuesta) setAsunto(rellenar(p.asunto ?? "", datos));
    setCuerpo(rellenar(p.cuerpo, datos));
  }

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    if (!asunto.trim()) return setError("Falta el asunto.");
    if (!cuerpo.trim()) return setError("Falta el texto del correo.");
    const r = await correr(() => llamar("POST", "/mensajes", {
      persona_id: persona.id,
      ...(oportunidadId ? { oportunidad_id: oportunidadId } : {}),
      asunto: asunto.trim(),
      cuerpo: cuerpo.trim(),
      ...(plantillaId ? { plantilla_id: Number(plantillaId) } : {}),
      ...(respuesta ? { hilo: respuesta.hilo } : {}),
      categoria,
    }, { clave: crypto.randomUUID() }), { refrescar: false });
    // Con éxito o con fallo el intento queda en el historial: se refresca igual.
    refrescar();
    if (r) alTerminar();
  }

  return (
    <form onSubmit={enviar} className="grid gap-4 px-[18px] py-4 sm:grid-cols-2">
      {respuesta && <p className="nota sm:col-span-2">Respondes en un hilo que ya existe.</p>}
      <Campo etiqueta="Tipo">
        <select value={categoria} onChange={(e) => elegirTipo(e.target.value as Categoria)} className="campo">
          {tipos.map((t) => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Plantilla">
        <select value={plantillaId} onChange={(e) => elegirPlantilla(e.target.value)} className="campo">
          <option value="">Sin plantilla</option>
          {delTipo.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Asunto" className="sm:col-span-2"><input maxLength={200} value={asunto} onChange={(e) => setAsunto(e.target.value)} className="campo" /></Campo>
      <Campo etiqueta="Texto del correo" className="sm:col-span-2"><textarea rows={8} maxLength={10000} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} className="campo" /></Campo>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={enviando} className="boton-secundario">{enviando ? "Enviando…" : "Enviar correo"}</button>
        {error && <p role="alert" className="min-w-0 break-words text-[14px] text-[var(--peligro)]">{error}</p>}
      </div>
    </form>
  );
}
