"use client";

import { fecha } from "@/lib/crm/formato";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";

/** Consentimiento de la persona para recibir novedades y artículos del blog (el blog solo sale a quien lo marcó). */
export function NovedadesPersona({ id, aceptaAt, puedeCambiar }: { id: number; aceptaAt: string | null; puedeCambiar: boolean }) {
  const { enviando, error, correr } = useAccion();
  const cambiar = (acepta: boolean) => correr(() => llamar("POST", `/personas/${id}/novedades`, { acepta }, { clave: crypto.randomUUID() }));
  return (
    <div className="bloque flex min-w-0 flex-col gap-1.5 px-4 py-3">
      <label className="flex min-w-0 items-start gap-3 text-[14px]">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--acento)]" checked={!!aceptaAt} disabled={!puedeCambiar || enviando} onChange={(e) => cambiar(e.target.checked)} />
        <span className="min-w-0 break-words">Quiere recibir novedades y artículos del blog</span>
      </label>
      {aceptaAt && <p className="nota pl-8">Desde el {fecha(aceptaAt)}</p>}
      {error && <p role="alert" className="min-w-0 break-words pl-8 text-[13px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
