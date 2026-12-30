"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { detectorRabia, esClicMuerto } from "@/lib/social/seguimiento";

/** El dato que recibe `/api/web/t`. Sin cookies ni nada guardado en el dispositivo; nunca lo que la persona escribe. */
const TRAMO = 60_000; // Más de un minuto sin mover la página es ausencia, no lectura.
const ETIQUETAS: Record<string, string> = { FOOTER: "pie", HEADER: "barra", ARTICLE: "articulo" };
const nombre = (e: Element | null | undefined) => (e ? e.id || ETIQUETAS[e.tagName] || null : null);

/** Tras el primer cambio de página sin recarga, `document.referrer` sigue diciendo de dónde vino la primera. */
let primera = true;

/**
 * Mide una página pública: cuánto se ve cada sección, dónde se va la persona,
 * desde dónde oprime reservar y qué toca que no responde. Manda al entrar, al
 * ocultarse la página y al reservar. `conTexto` añade las primeras palabras de
 * lo que no respondió; solo donde todo el texto es nuestro.
 */
export function Medidor({ conTexto = false }: { conTexto?: boolean }) {
  const ruta = usePathname();

  useEffect(() => {
    if (navigator.webdriver || !crypto.randomUUID || !navigator.sendBeacon) return;
    const id = crypto.randomUUID();
    const referente = primera ? document.referrer : location.origin;
    primera = false;
    const busqueda = location.search;
    const rabia = detectorRabia();
    const secciones: Record<string, number> = {};
    const malos: { que: string; seccion: string | null; rabia: boolean }[] = [];
    let actual: string | null = null;
    let reservar: string | null = null;
    let reserva = false;
    let total = 0;
    let fondo = 0;
    let marca = document.hidden ? null : performance.now();

    const sumar = () => {
      const ahora = performance.now();
      if (marca !== null) {
        const ms = Math.min(ahora - marca, TRAMO);
        total += ms;
        if (actual) secciones[actual] = (secciones[actual] ?? 0) + ms;
      }
      marca = document.hidden ? null : ahora;
    };
    const mandar = () => {
      sumar();
      navigator.sendBeacon("/api/web/t", JSON.stringify({
        id, ruta, referente, busqueda, reservar, reserva, malos, ultima: actual,
        segundos: total / 1000, scroll: fondo,
        secciones: Object.fromEntries(Object.entries(secciones).map(([k, ms]) => [k, ms / 1000])),
      }));
    };

    const bajar = () => { fondo = Math.max(fondo, Math.min((scrollY + innerHeight) / document.documentElement.scrollHeight, 1)); };
    const alMover = () => { bajar(); sumar(); };
    const alCambiar = () => { if (document.hidden) mandar(); else sumar(); };
    /** Pasos dentro de una página sin secciones: la agenda avisa al elegir hora y al reservar. */
    const alPaso = (e: Event) => {
      sumar();
      actual = (e as CustomEvent<string>).detail;
      if (actual === "reserva") { reserva = true; mandar(); }
    };
    const alClic = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      sumar();
      if (el.closest('a[href^="/agendar"]')) reservar = nombre(el.closest("[id], footer, header")) ?? "otro";
      const cadena = [];
      for (let n: Element | null = el; n && n.tagName !== "BODY"; n = n.parentElement) {
        cadena.push({ etiqueta: n.tagName, rol: n.getAttribute("role"), clicable: n.hasAttribute("onclick") });
      }
      const repetido = rabia(performance.now(), e.clientX, e.clientY);
      // Tocar el fondo o un párrafo suelto no es un tropiezo; una imagen o un título que no abre nada, sí. Tres toques seguidos lo son siempre.
      const parece = /^(IMG|SVG|PATH|PICTURE|FIGURE|H[1-6]|LI|SPAN|STRONG|B)$/i.test(el.tagName);
      if (malos.length >= 20 || !(repetido || (parece && esClicMuerto(cadena)))) return;
      const propio = conTexto && !el.closest("form, [role=status], [contenteditable]");
      const texto = propio ? (el.getAttribute("alt") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50) : "";
      malos.push({ que: texto ? `${el.tagName.toLowerCase()} «${texto}»` : el.tagName.toLowerCase(), seccion: nombre(el.closest("section[id], footer, header, article")) ?? actual, rabia: repetido });
    };

    const ojo = new IntersectionObserver((vistas) => {
      for (const v of vistas) if (v.isIntersecting) { sumar(); actual = nombre(v.target); }
    }, { rootMargin: "-50% 0px -50% 0px" });
    document.querySelectorAll("section[id], article, footer").forEach((s) => ojo.observe(s));

    addEventListener("scroll", alMover, { passive: true });
    document.addEventListener("visibilitychange", alCambiar);
    document.addEventListener("click", alClic, true);
    addEventListener("web:paso", alPaso);
    bajar();
    mandar();
    return () => {
      mandar();
      ojo.disconnect();
      removeEventListener("scroll", alMover);
      document.removeEventListener("visibilitychange", alCambiar);
      document.removeEventListener("click", alClic, true);
      removeEventListener("web:paso", alPaso);
    };
  }, [ruta, conTexto]);

  return null;
}
