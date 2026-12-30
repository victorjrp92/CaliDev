"use client";

import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { FormPago } from "./form-pago";

/** Paga de una vez todos los premios pendientes de un vendedor. */
export function PagarPremios({ vendedorId }: { vendedorId: number }) {
  const [abierto, setAbierto] = useState(false);
  const { enviando, error, correr } = useAccion();

  async function pagar(d: { metodo: string; fecha?: string }) {
    if (await correr(() => llamar("POST", "/comisiones/premios", { vendedor_id: vendedorId, ...d }, { clave: crypto.randomUUID() }))) setAbierto(false);
  }

  return (
    <div className="flex min-w-[200px] flex-col gap-2">
      <button type="button" className="boton-chico w-fit" data-tono="si" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>Pagar premio</button>
      {abierto && <FormPago enviando={enviando} alPagar={pagar} />}
      {error && <p role="alert" className="text-[12.5px] text-[var(--peligro)]">{error}</p>}
    </div>
  );
}
