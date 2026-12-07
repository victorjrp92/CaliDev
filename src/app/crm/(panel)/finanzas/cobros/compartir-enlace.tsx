"use client";

import { useEffect, useState } from "react";

/** Copiar el enlace de firma del acuerdo o mandarlo por WhatsApp (para clientes sin correo). */
export function CompartirEnlace({ acuerdoId, enlace, persona }: { acuerdoId: number; enlace: string; persona: string | null }) {
  const [copiado, setCopiado] = useState(false);
  const [falloCopia, setFalloCopia] = useState(false);
  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 2000);
    return () => clearTimeout(t);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      setFalloCopia(false);
      setCopiado(true);
    } catch {
      setFalloCopia(true);
    }
  }

  const nombre = persona?.trim().split(/\s+/)[0];
  const texto = `Hola${nombre ? ` ${nombre}` : ""}, te comparto el acuerdo de pago N.º ${acuerdoId} con las nuevas fechas. Lo firmas aquí en un minuto: ${enlace}`;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="boton-chico" onClick={copiar}>{copiado ? "Copiado" : "Copiar enlace"}</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer" className="boton-chico" data-tono="si">Enviar por WhatsApp</a>
      </div>
      {falloCopia && <p role="alert" className="nota break-all">No se pudo copiar. Cópialo a mano: {enlace}</p>}
    </div>
  );
}
