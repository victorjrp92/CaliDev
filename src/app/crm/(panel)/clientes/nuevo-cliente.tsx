"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../campo";

type Opcion = { id: number | string; nombre: string };
const VACIO = { nombre: "", plantilla: "", responsable_id: "", instancia_url: "", notas: "" };

/**
 * Cliente a mano, para los que llegaron antes del CRM. Los nuevos nacen solos
 * al ganar la oportunidad en Ventas.
 */
export function NuevoCliente({ abierto = false, plantillas, usuarios }: { abierto?: boolean; plantillas: Opcion[]; usuarios: Opcion[] }) {
  const router = useRouter();
  const [f, setF] = useState(VACIO);
  const [clave] = useState(() => crypto.randomUUID());
  const { enviando, error, correr } = useAccion();
  const pon = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    const cuerpo: Record<string, unknown> = { nombre: f.nombre };
    if (f.plantilla) cuerpo.plantilla = f.plantilla;
    if (f.responsable_id) cuerpo.responsable_id = Number(f.responsable_id);
    if (f.instancia_url.trim()) cuerpo.instancia_url = f.instancia_url.trim();
    if (f.notas.trim()) cuerpo.notas = f.notas;
    const r = await correr(() => llamar<{ proyecto: { id: number } }>("POST", "/proyectos", cuerpo, { clave }), { refrescar: false });
    if (r) router.push(`/crm/clientes/${r.proyecto.id}`);
  }

  return (
    <details open={abierto} className="bloque px-4 py-3">
      <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Nuevo cliente</summary>
      <form onSubmit={crear} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre" ayuda="El negocio, como lo llamamos entre nosotros." className="sm:col-span-2"><input required maxLength={200} value={f.nombre} onChange={pon("nombre")} className="campo" /></Campo>
        <Campo etiqueta="Formulario de arranque" ayuda="Crea el enlace para que el cliente nos cuente su negocio.">
          <select value={f.plantilla} onChange={pon("plantilla")} className="campo">
            <option value="">Sin formulario</option>
            {plantillas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Responsable" ayuda="Si lo dejas vacío, quedas tú.">
          <select value={f.responsable_id} onChange={pon("responsable_id")} className="campo">
            <option value="">Yo</option>
            {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Dirección de su sistema" ayuda="Donde entra el cliente, con https://" className="sm:col-span-2"><input type="url" inputMode="url" maxLength={500} value={f.instancia_url} onChange={pon("instancia_url")} placeholder="https://" className="campo" /></Campo>
        <Campo etiqueta="Notas" className="sm:col-span-2"><textarea rows={3} maxLength={5000} value={f.notas} onChange={pon("notas")} className="campo" /></Campo>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={enviando} className="boton-principal">{enviando ? "Creando…" : "Crear cliente"}</button>
          {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
        </div>
      </form>
    </details>
  );
}
