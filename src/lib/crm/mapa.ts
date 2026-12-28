import type { Actor } from "./actor";
import { ETAPAS_ABIERTAS } from "./etapas";
import { diasDesde, frio, urgencia } from "./etapas-guia";
import { cuando, fecha } from "./formato";
import { puede } from "./guardia";
import { listarOportunidades } from "./oportunidades";
import { type Avance, avanceDe, DIAS_TERMINADO, etapaFinal, etapaInicial, PROCESOS, type Proceso } from "./procesos";
import { listarProyectos } from "./proyectos";
import { type Columna, type Tarjeta, tableroClientes, tableroVenta } from "./tablero";
import { tareasDeTableros, type Tarea } from "./tareas";

/**
 * El tablero de cada proceso y el mapa que los junta (28-dic-2026). Los de
 * tareas (Marketing, Desarrollo, Administración) se arman aquí; Venta y
 * Clientes se leen de sus tableros de siempre. `soloDe`: solo lo que tiene a
 * cargo esa persona.
 */
export type EtapaMapa = { clave: string; nombre: string; n: number; atrasadas: number };
/** Lo que llevamos = avanzaron + nuevas + quietas. */
export type Conteo = { llevamos: number; avanzaron: number; nuevas: number; quietas: number; terminadas: number };
export type FilaMapa = {
  clave: string;
  nombre: string;
  que: string;
  /** Su tablero. */
  href: string;
  /** Lo que sigue abierto (sin lo terminado). */
  abiertas: number;
  /** Con la fecha vencida o con más días de la cuenta en su etapa. */
  atrasadas: number;
  /** Lo terminado en los últimos 30 días; null si ese proceso no lo cuenta aquí. */
  terminadas: number | null;
  conteo: Conteo;
  etapas: EtapaMapa[];
  /** Lo que se está moviendo, lo más atrasado primero. */
  enMarcha: { id: number; titulo: string; etapa: string; atrasada: boolean; href: string }[];
};

const EN_MARCHA = 4;

/** Cuánto se lleva y cómo va; `final` es la etapa de lo terminado, si el tablero la tiene. */
export function contar(columnas: Columna[], final: string | null): Conteo {
  const t = columnas.flatMap((c) => c.tarjetas);
  const n = (a: Avance) => t.filter((x) => x.avance === a).length;
  const [avanzaron, nuevas, quietas] = [n("avanzo"), n("nueva"), n("quieta")];
  return { llevamos: avanzaron + nuevas + quietas, avanzaron, nuevas, quietas, terminadas: t.filter((x) => x.etapa === final).length };
}

export function tableroProceso(p: Proceso, tareas: Tarea[], ahora = new Date()): Columna[] {
  const final = etapaFinal(p);
  return p.etapas.map((e) => {
    const tarjetas = tareas.filter((t) => t.area === p.clave && (t.etapa ?? etapaInicial(p)) === e.clave).map((t): Tarjeta => {
      const dias = diasDesde(t.etapa_at ?? t.created_at, ahora);
      const vence = cuando(t.vence_at, ahora);
      const vencida = e.clave !== final && vence.vencido;
      const etiquetas: Tarjeta["etiquetas"] = [];
      if (t.meta) etiquetas.push({ texto: t.meta, tono: "info" });
      else if (e.clave !== final) etiquetas.push({ texto: "Sin meta" });
      if (t.vence_at && e.clave !== final) etiquetas.push({ texto: `${vencida ? "Venció" : "Vence"} ${vence.texto}`, tono: vencida ? "alerta" : undefined });
      return {
        id: t.id,
        href: `/crm/procesos/${p.clave}?tarea=${t.id}`,
        titulo: t.titulo,
        detalle: t.asignada ?? "Sin asignar",
        etapa: e.clave,
        nombreEtapa: e.nombre,
        dias,
        limite: e.limite,
        frio: vencida ? "vencido" : frio(dias, e.limite),
        cita: null,
        etiquetas,
        uso7: null,
        estrategia: e.guia,
        mensaje: null,
        proximoPaso: t.vence_at ? fecha(t.vence_at) : null,
        contacto: null,
        responsableId: t.asignada_a,
        avance: e.clave === final ? null : avanceDe(t.created_at, t.etapa_at, ahora),
      };
    });
    const peso = (t: Tarjeta) => (t.frio === "vencido" ? 1000 : 0) + urgencia(t.dias, t.limite);
    // Lo terminado va al revés: lo más reciente arriba.
    tarjetas.sort(e.clave === final ? (a, b) => a.dias - b.dias || b.id - a.id : (a, b) => peso(b) - peso(a));
    return {
      clave: e.clave,
      nombre: e.nombre,
      estrategia: e.guia,
      limite: e.limite,
      sinLimite: e.clave === final ? "Terminado" : "Sin límite de días",
      vacia: "Nada aquí.",
      tarjetas,
    };
  });
}

function fila(d: Pick<FilaMapa, "clave" | "nombre" | "que" | "href">, columnas: Columna[], final: string | null, enlace: (t: Tarjeta) => string): FilaMapa {
  const abiertas = columnas.filter((c) => c.clave !== final);
  const vencidas = (c: Columna) => c.tarjetas.filter((t) => t.frio === "vencido").length;
  const primera = final ? columnas[0].clave : null; // en los de tareas, la primera etapa es la lista de espera
  return {
    ...d,
    abiertas: abiertas.reduce((n, c) => n + c.tarjetas.length, 0),
    atrasadas: abiertas.reduce((n, c) => n + vencidas(c), 0),
    terminadas: final ? (columnas.find((c) => c.clave === final)?.tarjetas.length ?? 0) : null,
    conteo: contar(columnas, final),
    etapas: columnas.map((c) => ({ clave: c.clave, nombre: c.nombre, n: c.tarjetas.length, atrasadas: c.clave === final ? 0 : vencidas(c) })),
    enMarcha: abiertas
      .flatMap((c) => c.tarjetas)
      .filter((t) => t.etapa !== primera || t.frio === "vencido")
      .sort((a, b) => Number(b.frio === "vencido") - Number(a.frio === "vencido") || urgencia(b.dias, b.limite) - urgencia(a.dias, a.limite))
      .slice(0, EN_MARCHA)
      .map((t) => ({ id: t.id, titulo: t.titulo, etapa: t.nombreEtapa, atrasada: t.frio === "vencido", href: enlace(t) })),
  };
}

/** Todos los procesos que este usuario puede ver, en el orden en que entra el trabajo: atraer, vender, construir, entregar, administrar. */
export async function mapaProcesos(actor: Actor, o: { soloDe?: number | null; ahora?: Date } = {}): Promise<FilaMapa[]> {
  const ahora = o.ahora ?? new Date();
  const yo = o.soloDe ?? null;
  const filas = new Map<string, FilaMapa>();

  if (puede(actor, "tareas:leer")) {
    const tareas = await tareasDeTableros({ asignadaA: yo, diasTerminado: DIAS_TERMINADO });
    for (const p of PROCESOS) {
      filas.set(p.clave, fila({ clave: p.clave, nombre: p.nombre, que: p.que, href: `/crm/procesos/${p.clave}` }, tableroProceso(p, tareas, ahora), etapaFinal(p), (t) => t.href));
    }
  }
  if (puede(actor, "ventas:leer")) {
    const ops = (await listarOportunidades({ limite: 1000 })).filter((x) => ETAPAS_ABIERTAS.includes(x.etapa) && (!yo || x.responsable_id === yo));
    filas.set("ventas", fila({ clave: "ventas", nombre: "Ventas", que: "Oportunidades abiertas, por etapa de las llamadas.", href: "/crm/ventas" }, tableroVenta(ops, ahora), null, (t) => t.href));
  }
  if (puede(actor, "proyectos:leer")) {
    const mios = yo ? new Set((await listarProyectos(actor, { responsableId: yo })).map((p) => p.id)) : null;
    const cols = (await tableroClientes(actor, ahora)).map((c) => ({ ...c, tarjetas: c.tarjetas.filter((t) => !mios || mios.has(t.id)) }));
    filas.set("clientes", fila({ clave: "clientes", nombre: "Clientes", que: "Entrega y acompañamiento después de ganar.", href: "/crm/ventas?vista=clientes" }, cols, null, (t) => t.href));
  }
  return ["marketing", "ventas", "desarrollo", "clientes", "administracion"].flatMap((k) => filas.get(k) ?? []);
}
