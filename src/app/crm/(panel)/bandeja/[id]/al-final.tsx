"use client";

import { useEffect, useRef } from "react";

/** Caja que se desplaza por dentro y baja al último mensaje cuando llega uno nuevo. */
export function AlFinal({ ultimo, children }: { ultimo: string; children: React.ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => { caja.current?.scrollTo({ top: caja.current.scrollHeight }); }, [ultimo]);
  return <div ref={caja} role="log" aria-label="Mensajes" tabIndex={0} className="max-h-[55dvh] overflow-y-auto">{children}</div>;
}
