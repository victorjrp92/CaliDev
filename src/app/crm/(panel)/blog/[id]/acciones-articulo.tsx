"use client";

import { useState } from "react";
import type { ArticuloCrm } from "@/lib/crm/blog/articulos";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";

type Props = {
  id: number;
  estado: ArticuloCrm["estado"];
  slug: string;
  titulo: string;
  descripcion: string;
  cuerpo: string;
  puedeEscribir: boolean;
  puedePublicar: boolean;
  /** El artículo ya dibujado; se cambia por el formulario mientras se edita. */
  children: React.ReactNode;
};

/** Publicar, corregir, retirar o descartar. Publicar pide un segundo toque: sale a la web al momento. */
export function AccionesArticulo({ id, estado, slug, puedeEscribir, puedePublicar, children, ...inicial }: Props) {
  const [modo, setModo] = useState<"leer" | "editar" | "confirmar">("leer");
  const [titulo, setTitulo] = useState(inicial.titulo);
  const [descripcion, setDescripcion] = useState(inicial.descripcion);
  const [cuerpo, setCuerpo] = useState(inicial.cuerpo);
  const { enviando, error, correr } = useAccion();

  async function accion(cual: "publicar" | "retirar" | "descartar") {
    if (await correr(() => llamar("POST", `/articulos/${id}/${cual}`, {}, { clave: crypto.randomUUID() }))) setModo("leer");
  }
  async function guardar() {
    if (await correr(() => llamar("PATCH", `/articulos/${id}`, { titulo: titulo.trim(), descripcion: descripcion.trim(), cuerpo: cuerpo.trim() }))) setModo("leer");
  }
  function cancelar() {
    setTitulo(inicial.titulo);
    setDescripcion(inicial.descripcion);
    setCuerpo(inicial.cuerpo);
    setModo("leer");
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {modo === "editar" && (
          <>
            <button type="button" disabled={enviando || !titulo.trim() || !descripcion.trim() || !cuerpo.trim()} onClick={guardar} className="boton-principal">{enviando ? "Guardando…" : "Guardar"}</button>
            <button type="button" disabled={enviando} onClick={cancelar} className="boton-secundario">Cancelar</button>
          </>
        )}
        {modo === "confirmar" && (
          <>
            <p className="fuerte">Saldrá en calidev.dev/es/blog al momento.</p>
            <button type="button" disabled={enviando} onClick={() => accion("publicar")} className="boton-principal">{enviando ? "Publicando…" : "Sí, publicar"}</button>
            <button type="button" disabled={enviando} onClick={() => setModo("leer")} className="boton-secundario">Todavía no</button>
          </>
        )}
        {modo === "leer" && (
          <>
            {estado === "borrador" && puedePublicar && <button type="button" onClick={() => setModo("confirmar")} className="boton-principal">Publicar</button>}
            {estado === "borrador" && puedeEscribir && <button type="button" onClick={() => setModo("editar")} className="boton-secundario">Editar</button>}
            {estado === "publicado" && <a href={`/es/blog/${slug}`} target="_blank" rel="noreferrer" className="boton-secundario">Ver en la web</a>}
            {estado === "publicado" && puedePublicar && <button type="button" disabled={enviando} onClick={() => accion("retirar")} className="boton-secundario" data-tono="no">Retirar de la web</button>}
            {(estado === "borrador" || estado === "tema") && puedeEscribir && <button type="button" disabled={enviando} onClick={() => accion("descartar")} className="boton-secundario" data-tono="no">Descartar</button>}
          </>
        )}
      </div>
      {error && <p role="alert" className="min-w-0 break-words text-[13px] text-[var(--peligro)]">{error}</p>}
      {modo === "editar" ? (
        <div className="bloque grid gap-4 p-5">
          <Campo etiqueta="Título"><input maxLength={120} value={titulo} onChange={(e) => setTitulo(e.target.value)} className="campo" /></Campo>
          <Campo etiqueta="Resumen que sale en Google"><textarea rows={3} maxLength={200} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className="campo" /></Campo>
          <Campo etiqueta="Texto" ayuda="Los títulos de cada parte empiezan con ## y las listas con un guion."><textarea rows={24} maxLength={20000} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} className="campo" /></Campo>
        </div>
      ) : children}
    </div>
  );
}
