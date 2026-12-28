import type { Actor } from "./actor";
import { type Etapa, ETAPAS_ABIERTAS, NOMBRE_ETAPA } from "./etapas";
import { ETAPAS_CLIENTE, type EtapaCliente, etapaCliente, NOMBRE_ETAPA_CLIENTE } from "./etapas-clientes";
import { diasDesde, type Frio, frio, GUIA_CLIENTES, GUIA_VENTA, mensajeDe, urgencia } from "./etapas-guia";
import { plata } from "./formato";
import { type Avance, avanceDe } from "./procesos";
import { ORIGENES } from "./listas-venta";
import type { Oportunidad } from "./oportunidades";
import { listarProyectos } from "./proyectos";
import { usoDe } from "./uso";

/**
 * Los dos tableros de Ventas (6-dic-2026): Venta (oportunidades abiertas por
 * etapa) y Clientes (proyectos por etapa calculada). Cada tarjeta trae lo que
 * pinta el tablero y el panel del caso: días en la etapa contra su límite, la
 * estrategia y el mensaje sugerido. Cada columna viene ordenada por urgencia.
 */
export type Tarjeta = {
  id: number;
  /** Ficha completa. */
  href: string;
  titulo: string;
  detalle: string | null;
  etapa: string;
  nombreEtapa: string;
  dias: number;
  limite: number | null;
  frio: Frio;
  /** Fecha que espera la etapa (la cita), si la tiene. */
  cita: string | null;
  etiquetas: { texto: string; tono?: "verde" | "info" | "alerta" }[];
  /** Sesiones de los últimos 7 días; null si no se mide. */
  uso7: number[] | null;
  estrategia: string;
  mensaje: string | null;
  proximoPaso: string | null;
  contacto: string | null;
  /** Si se movió en la última semana; null si ya no tiene que moverse (terminado o cliente activo). */
  avance: Avance | null;
  /** Responsable de la oportunidad (Venta); null en Clientes o sin responsable. */
  responsableId: number | null;
};

export type Columna = {
  clave: string; nombre: string; estrategia: string; limite: number | null; tarjetas: Tarjeta[];
  /** Qué decir cuando la etapa no tiene límite (por defecto, que espera la cita) y cuando está vacía. */
  sinLimite?: string; vacia?: string;
};

const ESPERA_CITA: Etapa[] = ["llamada1_agendada", "llamada2_agendada"];
const ordenar = (t: Tarjeta[]) => t.sort((a, b) => urgencia(b.dias, b.limite) - urgencia(a.dias, a.limite));

export function tableroVenta(ops: Oportunidad[], ahora = new Date()): Columna[] {
  return ETAPAS_ABIERTAS.map((e) => {
    const g = GUIA_VENTA[e]!;
    const tarjetas = ops.filter((o) => o.etapa === e).map((o): Tarjeta => {
      const dias = diasDesde(o.etapa_desde ?? o.created_at, ahora);
      const etiquetas: Tarjeta["etiquetas"] = [];
      if (o.origen) etiquetas.push({ texto: ORIGENES[o.origen] ?? o.origen });
      if (o.valor_arranque) etiquetas.push({ texto: plata(o.valor_arranque, o.moneda), tono: "verde" });
      return {
        id: o.id,
        href: `/crm/ventas/${o.id}`,
        titulo: o.persona ?? o.titulo,
        detalle: o.empresa ?? (o.persona ? o.titulo : null),
        etapa: e,
        nombreEtapa: NOMBRE_ETAPA[e],
        dias,
        limite: g.limite,
        frio: frio(dias, g.limite),
        cita: ESPERA_CITA.includes(e) ? o.proximo_paso_at : null,
        etiquetas,
        uso7: null,
        estrategia: g.estrategia,
        mensaje: mensajeDe(g.mensaje, { nombre: o.persona, empresa: o.empresa }),
        proximoPaso: o.proximo_paso,
        contacto: [o.whatsapp, o.correo].filter(Boolean).join(" · ") || null,
        avance: avanceDe(o.created_at, o.etapa_desde, ahora),
        responsableId: o.responsable_id,
      };
    });
    return { clave: e, nombre: NOMBRE_ETAPA[e], estrategia: g.estrategia, limite: g.limite, tarjetas: ordenar(tarjetas) };
  });
}

export async function tableroClientes(actor: Actor, ahora = new Date()): Promise<Columna[]> {
  const proyectos = await listarProyectos(actor);
  const uso = await usoDe(proyectos.map((p) => p.id), ahora);
  const tarjetas: Tarjeta[] = [];
  for (const p of proyectos) {
    const u = uso.get(p.id)!;
    const e = etapaCliente({ estado: p.estado, arranqueEnviado: !!p.arranque?.enviado_at, uso7: u.uso7, usoTotal: u.total });
    if (!e) continue;
    const g = GUIA_CLIENTES[e];
    // En riesgo por falta de uso: los días cuentan desde el último día que la usaron.
    const desde = e === "en_riesgo" && p.estado === "activo" && u.ultimo_dia_con_uso ? `${u.ultimo_dia_con_uso}T12:00:00-05:00` : (p.estado_at ?? p.created_at);
    const dias = diasDesde(desde, ahora);
    const etiquetas: Tarjeta["etiquetas"] = [];
    if (p.producto) etiquetas.push({ texto: p.producto });
    if (p.arranque && !p.arranque.enviado_at) etiquetas.push({ texto: `Arranque ${p.arranque.porcentaje} %`, tono: "info" });
    if (!p.arranque && p.estado === "arranque") etiquetas.push({ texto: "Sin formulario de arranque", tono: "alerta" });
    if (p.estado === "pausado") etiquetas.push({ texto: "Pausado", tono: "alerta" });
    if (p.estado === "activo" && u.uso7 === null) etiquetas.push({ texto: "Uso sin medir" });
    if (p.incidencias_abiertas) etiquetas.push({ texto: `${p.incidencias_abiertas} incidencia${p.incidencias_abiertas === 1 ? "" : "s"}`, tono: "alerta" });
    tarjetas.push({
      id: p.id,
      href: `/crm/clientes/${p.id}`,
      titulo: p.persona ?? p.nombre,
      detalle: p.empresa ?? (p.persona ? p.nombre : null),
      etapa: e,
      nombreEtapa: NOMBRE_ETAPA_CLIENTE[e],
      dias,
      limite: g.limite,
      frio: frio(dias, g.limite),
      cita: null,
      etiquetas,
      uso7: u.uso7,
      estrategia: g.estrategia,
      mensaje: mensajeDe(g.mensaje, { nombre: p.persona, empresa: p.empresa ?? p.nombre }),
      proximoPaso: null,
      contacto: null,
      avance: e === "activo" ? null : avanceDe(p.created_at, p.estado_at, ahora),
      responsableId: null,
    });
  }
  return ETAPAS_CLIENTE.map((e: EtapaCliente) => ({
    clave: e,
    nombre: NOMBRE_ETAPA_CLIENTE[e],
    estrategia: GUIA_CLIENTES[e].estrategia,
    limite: GUIA_CLIENTES[e].limite,
    tarjetas: ordenar(tarjetas.filter((t) => t.etapa === e)),
  }));
}

/** Cuántas tarjetas se están enfriando o ya vencieron. */
export const frias = (cols: Columna[]) => cols.reduce((n, c) => n + c.tarjetas.filter((t) => t.frio !== "al_dia").length, 0);
