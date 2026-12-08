"use client";

import { useState } from "react";
import type { Mensaje, Plantilla } from "@/lib/crm/mensajes";
import { Vacio } from "../vacio";
import { type Destinatario, EscribirCorreo, type Respuesta } from "./escribir-correo";
import { HiloCorreos } from "./hilo-correos";

/** Agrupa por hilo, el de movimiento más reciente primero; dentro de cada hilo, en orden de llegada. */
function porHilo(mensajes: Mensaje[]): Mensaje[][] {
  const hilos = new Map<string, Mensaje[]>();
  for (const m of mensajes) hilos.set(m.hilo, [...(hilos.get(m.hilo) ?? []), m]);
  const fin = (h: Mensaje[]) => Math.max(...h.map((m) => new Date(m.created_at).getTime()));
  return [...hilos.values()].sort((a, b) => fin(b) - fin(a));
}

/**
 * Historial de correos más redactor. Guarda a qué hilo se responde: «Responder»
 * abre el redactor ya apuntando a ese hilo. `persona` null = la oportunidad no tiene persona, no hay a quién escribir.
 */
export function Correos({ mensajes, persona, correo, oportunidadId, plantillas, vendedor, puedeEnviar }: {
  mensajes: Mensaje[];
  persona: Destinatario | null;
  correo: string | null;
  oportunidadId: number | null;
  plantillas: Plantilla[];
  vendedor: string;
  puedeEnviar: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [respuesta, setRespuesta] = useState<Respuesta | null>(null);
  const [vez, setVez] = useState(0);
  const hilos = porHilo(mensajes);
  const redactar = puedeEnviar && persona !== null;
  const sinCorreo = !correo?.trim();
  const sinTipos = persona !== null && persona.bajaComercial && persona.bajaServicio;

  function responder(hilo: string, asunto: string, categoria: Respuesta["categoria"]) {
    setRespuesta({ hilo, asunto, categoria });
    setVez((v) => v + 1);
    setAbierto(true);
  }

  function terminar() {
    setAbierto(false);
    setRespuesta(null);
    setVez((v) => v + 1);
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {redactar && persona && (
        sinCorreo ? (
          <p className="bloque break-words px-4 py-3 text-[14px]">{persona.nombre} no tiene correo: agrégalo en Editar datos.</p>
        ) : sinTipos ? (
          <p className="bloque break-words px-4 py-3 text-[14px]">{persona.nombre} pidió no recibir correos comerciales ni avisos de servicio. No se le puede escribir.</p>
        ) : (
          <details open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)} className="bloque min-w-0">
            <summary className="cursor-pointer select-none px-4 py-3 font-semibold text-[var(--acento-texto)]">Escribir correo</summary>
            <EscribirCorreo key={vez} persona={persona} oportunidadId={oportunidadId} plantillas={plantillas} vendedor={vendedor} respuesta={respuesta} alTerminar={terminar} />
          </details>
        )
      )}
      {hilos.length ? hilos.map((h) => (
        <HiloCorreos key={h[0].hilo} mensajes={h} onResponder={redactar && !sinCorreo && !sinTipos ? responder : undefined} />
      )) : <Vacio>Sin correos todavía.</Vacio>}
    </div>
  );
}
