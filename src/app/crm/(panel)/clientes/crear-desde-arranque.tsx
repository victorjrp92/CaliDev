"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Un arranque de antes del CRM pasa a ser un cliente con su ficha; al crearlo se abre. */
export function CrearDesdeArranque({ arranqueId, nombre }: { arranqueId: number; nombre: string }) {
  const router = useRouter();
  const [clave] = useState(() => crypto.randomUUID());
  const { enviando, error, correr } = useAccion();
  async function crear() {
    const r = await correr(() => llamar<{ proyecto: { id: number } }>("POST", "/proyectos", { arranque_id: arranqueId, nombre }, { clave }), { refrescar: false });
    if (r) router.push(`/crm/clientes/${r.proyecto.id}`);
  }
  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" disabled={enviando} onClick={crear} className="boton-chico" data-tono="si">{enviando ? "Creando…" : "Crear cliente"}</button>
      {error && <span role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</span>}
    </span>
  );
}
