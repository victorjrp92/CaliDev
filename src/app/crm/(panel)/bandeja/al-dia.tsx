"use client";

import { useEffect } from "react";
import { useRefrescar } from "@/lib/crm/refresco";

/** Trae los mensajes nuevos cada 20 s mientras la pestaña está a la vista. */
export function AlDia() {
  const refrescar = useRefrescar();
  useEffect(() => {
    const reloj = setInterval(() => { if (document.visibilityState === "visible") refrescar(); }, 20_000);
    return () => clearInterval(reloj);
  }, [refrescar]);
  return null;
}
