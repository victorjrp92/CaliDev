"use client";

import { useEffect } from "react";
import type { ConIdioma } from "@/lib/rutas/idioma";
import { montarMapa } from "@/lib/rutas/mapa";
import { montarOrigen } from "@/lib/rutas/origen";
import { montarPagina } from "@/lib/rutas/pagina";
import { montarPreguntas } from "@/lib/rutas/preguntas";
import { montarSector } from "@/lib/rutas/sector";
import { montarSeiri } from "@/lib/rutas/seiri";
import { montarServicios } from "@/lib/rutas/servicios";
import { montarVias } from "@/lib/rutas/vias";

/**
 * Da vida a la página ya pintada. Es el único componente de cliente: el resto
 * llega como HTML y se lee completo aunque el código no cargue.
 */
export function Interaccion({ idioma }: ConIdioma) {
  useEffect(() => {
    const control = new AbortController();
    const { signal } = control;
    const sector = montarSector(idioma, signal);
    const mapa = montarMapa(idioma, sector, signal);
    montarVias(signal);
    montarPagina(signal);
    montarServicios(signal);
    montarSeiri(signal);
    montarPreguntas(idioma, signal);
    montarOrigen(idioma, sector, mapa);
    return () => control.abort();
  }, [idioma]);
  return null;
}
