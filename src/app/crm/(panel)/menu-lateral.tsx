"use client";

import Link from "@/app/crm/(panel)/enlace";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { LogoCrm } from "../logo-crm";
import { Icono, type NombreIcono } from "./icono";
import { Salir } from "./salir";

type Item = { href: string; texto: string; icono: NombreIcono; cuenta?: number; pronto?: boolean };

/** Iniciales para el avatar: «Victor Ramos» → «VR». */
function iniciales(nombre: string) {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";
}

/**
 * Menú de secciones a la izquierda. Un ítem con `pronto` se anuncia sin
 * enlace hasta que la sección exista. En el teléfono el menú se vuelve una
 * fila que se desplaza de lado.
 */
export function MenuLateral({ nombre, rol, pendientes, esperan, agentes, flujos, finanzas, propias }: { nombre: string; rol: string; pendientes: number; esperan: number; agentes: boolean; flujos: boolean; finanzas: boolean; propias: boolean }) {
  const ruta = usePathname();
  const nav = useRef<HTMLElement>(null);
  // En el teléfono el menú es una fila que se desplaza: la sección activa tiene que quedar a la vista.
  useEffect(() => {
    const n = nav.current;
    const activo = n?.querySelector<HTMLElement>("[aria-current=page]");
    if (n && activo && n.scrollWidth > n.clientWidth) n.scrollTo({ left: activo.offsetLeft - (n.clientWidth - activo.offsetWidth) / 2 });
  }, [ruta]);
  const grupos: { titulo: string; items: Item[] }[] = [
    {
      titulo: "Día a día",
      items: [
        { href: "/crm/hoy", texto: "Hoy", icono: "sol" },
        { href: "/crm/bandeja", texto: "Bandeja", icono: "mensajes", cuenta: esperan },
        { href: "/crm/procesos", texto: "Procesos", icono: "mapa" },
        { href: "/crm/agenda", texto: "Agenda", icono: "calendario" },
        { href: "/crm/aprobaciones", texto: "Aprobaciones", icono: "escudo", cuenta: pendientes },
      ],
    },
    {
      titulo: "Comercial",
      items: [
        { href: "/crm/prospectos", texto: "Prospectos", icono: "lupa" },
        { href: "/crm/blog", texto: "Blog", icono: "documento" },
        { href: "/crm/web", texto: "Página web", icono: "globo" },
        { href: "/crm/ventas", texto: "Ventas", icono: "barras" },
        { href: "/crm/contactos", texto: "Contactos", icono: "personas" },
        { href: "/crm/contratos", texto: "Contratos", icono: "documento" },
        ...(finanzas ? [{ href: "/crm/finanzas", texto: "Finanzas", icono: "billete" } as Item] : []),
        ...(propias ? [{ href: "/crm/comisiones", texto: finanzas ? "Comisiones" : "Mis ventas", icono: "billete" } as Item] : []),
        ...(finanzas ? [{ href: "/crm/productos", texto: "Productos", icono: "caja" } as Item] : []),
      ],
    },
    {
      titulo: "Operación",
      items: [{ href: "/crm/clientes", texto: "Clientes", icono: "maletin" }],
    },
  ];
  const equipo: Item[] = [
    ...(agentes ? [{ href: "/crm/agentes", texto: "Agentes", icono: "robot" } as Item] : []),
    ...(flujos ? [{ href: "/crm/flujos", texto: "Flujos", icono: "robot" } as Item] : []),
  ];
  if (equipo.length) grupos.push({ titulo: "Equipo", items: equipo });

  return (
    <aside className="lateral">
      <Link href="/crm/hoy" className="marca">
        <LogoCrm />
        <span className="marca-nombre">Calidev</span>
        <span className="nota">CRM</span>
      </Link>

      <form action="/crm/contactos" method="get" role="search">
        <label className="buscador">
          <Icono nombre="lupa" tamano={15} grosor={2} />
          <span className="oculto">Buscar contactos</span>
          <input type="search" name="q" placeholder="Buscar contactos…" autoComplete="off" />
        </label>
      </form>

      <nav ref={nav} className="nav" aria-label="Secciones">
        {grupos.map((g) => (
          <div key={g.titulo} className="contents">
            <p className="grupo">{g.titulo}</p>
            {g.items.map((it) =>
              it.pronto ? (
                <span key={it.href} className="nav-item pronto" aria-disabled="true">
                  <Icono nombre={it.icono} />
                  {it.texto}
                  <span className="etq-pronto">Pronto</span>
                </span>
              ) : (
                <Link key={it.href} href={it.href} className="nav-item" aria-current={ruta === it.href || ruta.startsWith(`${it.href}/`) ? "page" : undefined}>
                  <Icono nombre={it.icono} />
                  {it.texto}
                  {!!it.cuenta && <span className="contador">{it.cuenta}<span className="oculto"> pendientes</span></span>}
                </Link>
              ),
            )}
          </div>
        ))}
      </nav>

      <div className="pie-lateral">
        <span className="avatar" aria-hidden="true">{iniciales(nombre)}</span>
        <span className="quien">
          <span className="fuerte truncate text-[13px]">{nombre}</span>
          <span className="nota">{rol}</span>
        </span>
        <Salir />
      </div>
    </aside>
  );
}
