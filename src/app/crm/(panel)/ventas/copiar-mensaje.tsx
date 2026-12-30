"use client";

import { useState } from "react";

/** Copia el mensaje sugerido para pegarlo en WhatsApp o en el correo. */
export function CopiarMensaje({ texto, clase = "boton w-fit" }: { texto: string; clase?: string }) {
  const [estado, setEstado] = useState<"listo" | "copiado" | "fallo">("listo");
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado("copiado");
    } catch {
      setEstado("fallo");
    }
    setTimeout(() => setEstado("listo"), 2000);
  }
  return (
    <button type="button" onClick={copiar} className={clase} aria-live="polite">
      {estado === "copiado" ? "Copiado" : estado === "fallo" ? "No se pudo copiar: selecciónalo a mano" : "Copiar mensaje"}
    </button>
  );
}
