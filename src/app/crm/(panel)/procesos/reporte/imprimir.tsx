"use client";

/** Abre el diálogo del navegador, donde también se guarda como PDF. */
export function Imprimir() {
  return <button type="button" onClick={() => window.print()} className="boton-principal">Imprimir o guardar PDF</button>;
}
