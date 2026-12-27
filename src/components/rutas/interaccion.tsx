"use client";

import { useEffect } from "react";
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
export function Interaccion() {
  useEffect(() => {
    const control = new AbortController();
    const { signal } = control;
    const sector = montarSector(signal);
    const mapa = montarMapa(sector, signal);
    montarVias(signal);
    montarPagina(signal);
    montarServicios(signal);
    montarSeiri(signal);
    montarPreguntas(signal);
    montarOrigen(sector, mapa);
    return () => control.abort();
  }, []);
  return null;
}
