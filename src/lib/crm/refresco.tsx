"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, useTransition } from "react";

const Contexto = createContext<() => void>(() => {});

/** Vuelve a pedir la página al servidor para que se vea el dato nuevo. Úsalo en vez de `router.refresh()`. */
export const useRefrescar = () => useContext(Contexto);

/**
 * Envuelve el panel y no el botón que refresca: ese botón suele desaparecer
 * (se cierra el formulario) antes de que llegue la respuesta.
 *
 * shortcut: con Next 16.2.4 y React 19.2.4 el refresco de una página rápida a
 * veces llega y no se pinta hasta que cambia algo en pantalla; por eso, mientras
 * siga pendiente, se cambia un número que nadie lee. Quitar al actualizar Next
 * si «guardar» en /crm/blog/[id] ya se ve sin esto en el build de producción.
 */
export function ProveedorRefresco({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [, empujar] = useState(0);

  useEffect(() => {
    if (!pendiente) return;
    const reloj = setInterval(() => empujar((n) => n + 1), 300);
    return () => clearInterval(reloj);
  }, [pendiente]);

  const refrescar = useCallback(() => iniciar(() => router.refresh()), [router]);
  return <Contexto.Provider value={refrescar}>{children}</Contexto.Provider>;
}
