"use client";

import { useState } from "react";
import { fecha } from "@/lib/crm/formato";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";

type Tipo = "comercial" | "servicio";
const NOMBRE: Record<Tipo, string> = { comercial: "Correos comerciales", servicio: "Avisos de servicio" };

/** Bajas de correo de la persona: qué no recibe, y (según el permiso) marcarla o quitarla. Quitar pide motivo. */
export function BajaPersona({ id, comercialAt, servicioAt, origen, puedeMarcar, puedeQuitar }: {
  id: number;
  comercialAt: string | null;
  servicioAt: string | null;
  origen: string | null;
  puedeMarcar: boolean;
  puedeQuitar: boolean;
}) {
  const puestas: Record<Tipo, string | null> = { comercial: comercialAt, servicio: servicioAt };
  const sinBaja = (Object.keys(puestas) as Tipo[]).filter((t) => !puestas[t]);
  const conBaja = (Object.keys(puestas) as Tipo[]).filter((t) => puestas[t]);
  const [modo, setModo] = useState<"marcar" | "quitar" | null>(null);
  const [tipo, setTipo] = useState<Tipo | "">("");
  const [motivo, setMotivo] = useState("");
  const { enviando, error, setError, correr } = useAccion();
  const opciones = modo === "quitar" ? conBaja : sinBaja;
  const elegido = opciones.includes(tipo as Tipo) ? (tipo as Tipo) : opciones[0];
  const verMarcar = puedeMarcar && sinBaja.length > 0;
  const verQuitar = puedeQuitar && conBaja.length > 0;

  function abrir(m: "marcar" | "quitar") {
    setModo(modo === m ? null : m);
    setTipo("");
    setMotivo("");
    setError(null);
  }

  async function confirmar(ev: React.FormEvent) {
    ev.preventDefault();
    if (!modo || !elegido) return;
    if (modo === "quitar" && !motivo.trim()) return setError("Di por qué se quita la baja.");
    const cuerpo = modo === "quitar" ? { tipo: elegido, quitar: true, motivo: motivo.trim() } : { tipo: elegido, ...(motivo.trim() ? { motivo: motivo.trim() } : {}) };
    const r = await correr(() => llamar("POST", `/personas/${id}/baja`, cuerpo, { clave: crypto.randomUUID() }));
    if (r) setModo(null);
  }

  if (!conBaja.length && !verMarcar) return null;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {conBaja.map((t) => (
        <p key={t} className="bloque break-words px-4 py-3 text-[14px]">
          <span className="pill pill-aviso mr-2 !whitespace-normal">{t === "comercial" ? "No recibe correos comerciales" : "No recibe avisos de servicio"}</span>
          <span className="nota">Desde {fecha(puestas[t])}{origen ? ` · ${origen}` : ""}</span>
        </p>
      ))}
      {(verMarcar || verQuitar) && (
        <div className="flex flex-wrap items-center gap-3">
          {verMarcar && <button type="button" className="boton-chico" onClick={() => abrir("marcar")}>Marcar baja</button>}
          {verQuitar && <button type="button" className="boton-chico" onClick={() => abrir("quitar")}>Quitar baja</button>}
        </div>
      )}
      {modo && elegido && (
        <form onSubmit={confirmar} className="bloque grid gap-4 px-[18px] py-4 sm:grid-cols-2">
          <Campo etiqueta="Qué baja">
            <select value={elegido} onChange={(e) => setTipo(e.target.value as Tipo)} className="campo">
              {opciones.map((t) => <option key={t} value={t}>{NOMBRE[t]}</option>)}
            </select>
          </Campo>
          <Campo etiqueta={modo === "quitar" ? "Motivo (obligatorio)" : "Motivo (opcional)"}>
            <input maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} className="campo" />
          </Campo>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button type="submit" disabled={enviando} className="boton-secundario">
              {enviando ? "Guardando…" : modo === "quitar" ? "Confirmar: quitar la baja" : "Confirmar: marcar la baja"}
            </button>
            {error && <p role="alert" className="min-w-0 break-words text-[14px] text-[var(--peligro)]">{error}</p>}
          </div>
        </form>
      )}
    </div>
  );
}
