import { sql } from "@/lib/db";
import { type Arranque, asegurarTabla as asegurarArranques, crearArranque, respuestasDe } from "@/lib/arranque/datos";
import { PLANTILLAS, plantillaDe } from "@/lib/arranque/plantillas";
import { avance } from "@/lib/arranque/validar";
import { type Actor, ErrorCrm } from "./actor";
import { auditar } from "./auditoria";
import { productoPorNombre } from "./catalogo";
import { exigir } from "./guardia";
import { oportunidadPorId } from "./oportunidades";

/**
 * Clientes ganados (spec §4, fase 2). Un proyecto es lo que se le entrega a
 * un cliente: su arranque (el formulario), la instancia desplegada, quién
 * responde (Victor o Karen) y el historial de soporte, incidencias y deploys.
 * Nace solo al ganar una oportunidad, o a mano para clientes de antes.
 */
export const ESTADOS_PROYECTO = ["arranque", "activo", "pausado", "cerrado"] as const;
export type EstadoProyecto = (typeof ESTADOS_PROYECTO)[number];
export const TIPOS_INCIDENCIA = ["incidencia", "soporte", "deploy"] as const;
export const SEVERIDADES = ["baja", "media", "alta"] as const;

const BASE_ENLACE = "https://calidev.dev/arranque/";

export type ResumenArranque = {
  id: number;
  cliente: string;
  negocio: string | null;
  plantilla: string;
  producto: string;
  enlace: string;
  porcentaje: number;
  enviado_at: string | null;
  created_at: string;
  proyecto_id: number | null;
};

export type Proyecto = {
  id: number;
  nombre: string;
  empresa_id: number | null;
  empresa: string | null;
  persona_id: number | null;
  persona: string | null;
  oportunidad_id: number | null;
  producto_id: number | null;
  producto: string | null;
  suscripcion_id: number | null;
  arranque_id: number | null;
  responsable_id: number | null;
  responsable: string | null;
  estado: EstadoProyecto;
  /** Cuándo pasó al estado actual. */
  estado_at: string | null;
  instancia_url: string | null;
  notas: string | null;
  creado_por: number | null;
  created_at: string;
  updated_at: string;
  incidencias_abiertas: number;
  arranque: ResumenArranque | null;
};

export type Incidencia = {
  id: number;
  proyecto_id: number;
  proyecto: string;
  tipo: (typeof TIPOS_INCIDENCIA)[number];
  titulo: string;
  detalle: string | null;
  severidad: (typeof SEVERIDADES)[number];
  estado: "abierta" | "resuelta";
  asignada_a: number | null;
  asignada: string | null;
  abierta_por: number | null;
  resuelta_at: string | null;
  resolucion: string | null;
  created_at: string;
};

const entero = (v: unknown, campo: string): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new ErrorCrm(400, "campo_invalido", `${campo} debe ser un id.`, campo);
  return n;
};

const textoLibre = (v: unknown, campo: string, max = 4000): string | null => {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") throw new ErrorCrm(400, "campo_invalido", `${campo} debe ser texto.`, campo);
  const t = v.trim();
  if (t.length > max) throw new ErrorCrm(400, "campo_invalido", `${campo}: máximo ${max} caracteres.`, campo);
  return t || null;
};

function url(v: unknown): string | null {
  const t = textoLibre(v, "instancia_url", 500);
  if (!t) return null;
  try {
    const u = new URL(t);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return u.toString();
  } catch {
    throw new ErrorCrm(400, "campo_invalido", "instancia_url debe ser una dirección web completa (https://…).", "instancia_url");
  }
}

function uno<T extends string>(v: unknown, lista: readonly T[], campo: string): T {
  if (typeof v === "string" && (lista as readonly string[]).includes(v)) return v as T;
  throw new ErrorCrm(400, "campo_invalido", `${campo}: ${lista.join(", ")}.`, campo);
}

function resumen(a: Arranque & { proyecto_id?: number | null }): ResumenArranque {
  const p = plantillaDe(a.plantilla);
  return {
    id: a.id,
    cliente: a.cliente,
    negocio: a.negocio,
    plantilla: p.id,
    producto: p.producto,
    enlace: `${BASE_ENLACE}${a.token}`,
    porcentaje: avance(respuestasDe(a), p.secciones).porcentaje,
    enviado_at: a.enviado_at,
    created_at: a.created_at,
    proyecto_id: a.proyecto_id ?? null,
  };
}

type Fila = Omit<Proyecto, "arranque">;

async function filas(ids: number[]): Promise<Proyecto[]> {
  if (!ids.length) return [];
  await asegurarArranques();
  const r = await sql<Fila>`
    SELECT p.id, p.nombre, p.empresa_id, e.nombre AS empresa, p.persona_id, pe.nombre AS persona, p.oportunidad_id,
      p.producto_id, pr.nombre AS producto, p.suscripcion_id, p.arranque_id, p.responsable_id, u.nombre AS responsable,
      p.estado, p.estado_at, p.instancia_url, p.notas, p.creado_por, p.created_at, p.updated_at,
      (SELECT count(*)::int FROM crm_incidencias i WHERE i.proyecto_id = p.id AND i.estado = 'abierta') AS incidencias_abiertas
    FROM crm_proyectos p
    LEFT JOIN crm_empresas e ON e.id = p.empresa_id
    LEFT JOIN crm_personas pe ON pe.id = p.persona_id
    LEFT JOIN crm_productos pr ON pr.id = p.producto_id
    LEFT JOIN crm_usuarios u ON u.id = p.responsable_id
    WHERE p.id = ANY(${ids}::int[])`;
  const conArranque = r.rows.filter((x) => x.arranque_id).map((x) => x.arranque_id!);
  const a = conArranque.length ? await sql<Arranque>`SELECT * FROM arranques WHERE id = ANY(${conArranque}::int[])` : { rows: [] };
  const porArranque = new Map(a.rows.map((x) => [x.id, x]));
  const porId = new Map(r.rows.map((x) => {
    const ar = x.arranque_id ? porArranque.get(x.arranque_id) : undefined;
    return [x.id, { ...x, arranque: ar ? resumen({ ...ar, proyecto_id: x.id }) : null }];
  }));
  return ids.map((id) => porId.get(id)).filter((x): x is Proyecto => !!x);
}

async function porId(id: number): Promise<Proyecto | null> {
  return (await filas([id]))[0] ?? null;
}

export async function proyectoPorId(actor: Actor | null, id: number): Promise<Proyecto> {
  if (actor) exigir(actor, "proyectos:leer");
  const p = await porId(id);
  if (!p) throw new ErrorCrm(404, "no_existe", `No hay proyecto ${id}.`);
  return p;
}

/** Sin estado, los que no están cerrados; `todos` trae también los cerrados. */
export async function listarProyectos(
  actor: Actor,
  f: { estado?: string | null; responsableId?: number | null; empresaId?: number | null } = {},
): Promise<Proyecto[]> {
  exigir(actor, "proyectos:leer");
  const estado = f.estado === "todos" || !f.estado ? null : uno(f.estado, ESTADOS_PROYECTO, "estado");
  const abiertos = !f.estado;
  const r = await sql<{ id: number }>`
    SELECT id FROM crm_proyectos
    WHERE (${estado}::text IS NULL OR estado = ${estado}) AND (NOT ${abiertos} OR estado <> 'cerrado')
      AND (${f.responsableId ?? null}::int IS NULL OR responsable_id = ${f.responsableId ?? null})
      AND (${f.empresaId ?? null}::int IS NULL OR empresa_id = ${f.empresaId ?? null})
    ORDER BY updated_at DESC, id DESC LIMIT 500`;
  return filas(r.rows.map((x) => x.id));
}

/** Responsable de un proyecto: una persona activa del equipo, nunca un agente. */
async function responsableValido(v: unknown): Promise<number | null> {
  const id = entero(v, "responsable_id");
  if (!id) return null;
  const r = await sql<{ tipo: string; activo: boolean }>`SELECT tipo, activo FROM crm_usuarios WHERE id = ${id}`;
  if (!r.rows[0] || r.rows[0].tipo !== "humano" || !r.rows[0].activo)
    throw new ErrorCrm(400, "campo_invalido", "El responsable debe ser una persona activa del equipo (Victor o Karen).", "responsable_id");
  return id;
}

async function existe(tabla: "crm_empresas" | "crm_personas" | "crm_oportunidades" | "crm_productos", id: number | null, campo: string) {
  if (!id) return;
  const r =
    tabla === "crm_empresas" ? await sql`SELECT 1 FROM crm_empresas WHERE id = ${id}`
    : tabla === "crm_personas" ? await sql`SELECT 1 FROM crm_personas WHERE id = ${id}`
    : tabla === "crm_oportunidades" ? await sql`SELECT 1 FROM crm_oportunidades WHERE id = ${id}`
    : await sql`SELECT 1 FROM crm_productos WHERE id = ${id}`;
  if (!r.rows[0]) throw new ErrorCrm(404, "no_existe", `No hay ${campo.replace(/_id$/, "")} ${id}.`, campo);
}

function plantillaValida(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "string" && v in PLANTILLAS) return v;
  throw new ErrorCrm(400, "campo_invalido", `plantilla: ${Object.keys(PLANTILLAS).join(" o ")}.`, "plantilla");
}

/** Enlaza un arranque suelto. Uno ya enlazado a otro proyecto da 409. */
async function enlazarArranque(proyectoId: number, v: unknown): Promise<void> {
  const id = entero(v, "arranque_id")!;
  await asegurarArranques();
  const a = await sql`SELECT 1 FROM arranques WHERE id = ${id}`;
  if (!a.rows[0]) throw new ErrorCrm(404, "no_existe", `No hay arranque ${id}.`, "arranque_id");
  const r = await sql<{ id: number }>`
    UPDATE crm_proyectos SET arranque_id = ${id}, updated_at = NOW()
    WHERE id = ${proyectoId} AND arranque_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM crm_proyectos x WHERE x.arranque_id = ${id})
    RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(409, "arranque_ocupado", "Ese arranque ya está en un proyecto, o este proyecto ya tiene uno.", "arranque_id");
}

/** Crea el formulario de arranque y lo enlaza, solo si el proyecto aún no tiene. */
async function nuevoArranque(proyectoId: number, plantilla: string, cliente: string, negocio: string | null): Promise<void> {
  const a = await crearArranque(cliente, negocio, plantilla);
  const r = await sql<{ id: number }>`UPDATE crm_proyectos SET arranque_id = ${a.id}, updated_at = NOW() WHERE id = ${proyectoId} AND arranque_id IS NULL RETURNING id`;
  if (!r.rows[0]) {
    await sql`DELETE FROM arranques WHERE id = ${a.id}`; // otro llegó primero: no dejar un formulario huérfano
    throw new ErrorCrm(409, "arranque_ocupado", "Este proyecto ya tiene arranque.", "plantilla");
  }
}

export type NuevoProyecto = {
  nombre?: unknown;
  empresaId?: unknown;
  personaId?: unknown;
  oportunidadId?: unknown;
  productoId?: unknown;
  responsableId?: unknown;
  /** Enlaza un arranque que ya existe (los de antes del CRM). */
  arranqueId?: unknown;
  /** Crea un arranque nuevo con esta plantilla. */
  plantilla?: unknown;
  instanciaUrl?: unknown;
  notas?: unknown;
};

export async function crearProyecto(actor: Actor, d: NuevoProyecto): Promise<Proyecto> {
  exigir(actor, "proyectos:escribir");
  const empresaId = entero(d.empresaId, "empresa_id");
  const personaId = entero(d.personaId, "persona_id");
  const oportunidadId = entero(d.oportunidadId, "oportunidad_id");
  const productoId = entero(d.productoId, "producto_id");
  await existe("crm_empresas", empresaId, "empresa_id");
  await existe("crm_personas", personaId, "persona_id");
  await existe("crm_oportunidades", oportunidadId, "oportunidad_id");
  await existe("crm_productos", productoId, "producto_id");
  const plantilla = plantillaValida(d.plantilla);
  if (plantilla && d.arranqueId) throw new ErrorCrm(400, "campo_invalido", "Elige uno: enlazar un arranque (arranque_id) o crear uno (plantilla).", "plantilla");
  let nombre = textoLibre(d.nombre, "nombre", 200);
  if (!nombre && empresaId) nombre = (await sql<{ nombre: string }>`SELECT nombre FROM crm_empresas WHERE id = ${empresaId}`).rows[0].nombre;
  if (!nombre) throw new ErrorCrm(400, "campo_requerido", "El proyecto necesita un nombre (o una empresa).", "nombre");
  const responsable = (await responsableValido(d.responsableId)) ?? (actor.usuario.tipo === "humano" ? actor.usuario.id : null);

  const r = await sql<{ id: number }>`
    INSERT INTO crm_proyectos (nombre, empresa_id, persona_id, oportunidad_id, producto_id, responsable_id, instancia_url, notas, creado_por)
    VALUES (${nombre}, ${empresaId}, ${personaId}, ${oportunidadId}, ${productoId}, ${responsable}, ${url(d.instanciaUrl)},
      ${textoLibre(d.notas, "notas")}, ${actor.usuario.id})
    ON CONFLICT (oportunidad_id) WHERE oportunidad_id IS NOT NULL DO NOTHING
    RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(409, "ya_existe", `La oportunidad ${oportunidadId} ya tiene proyecto.`, "oportunidad_id");
  const id = r.rows[0].id;
  if (d.arranqueId) await enlazarArranque(id, d.arranqueId);
  else if (plantilla) {
    const persona = personaId ? (await sql<{ nombre: string }>`SELECT nombre FROM crm_personas WHERE id = ${personaId}`).rows[0]?.nombre : null;
    const empresa = empresaId ? (await sql<{ nombre: string }>`SELECT nombre FROM crm_empresas WHERE id = ${empresaId}`).rows[0]?.nombre : null;
    await nuevoArranque(id, plantilla, persona ?? nombre, empresa ?? null);
  }
  const p = (await porId(id))!;
  await auditar(actor, "crear", "proyecto", id, null, p);
  return p;
}

/**
 * Campos en snake_case como en la API: nombre, estado, responsable_id,
 * instancia_url, notas; `arranque_id` enlaza uno suelto y `plantilla` crea uno
 * nuevo (solo si el proyecto aún no tiene).
 */
export async function editarProyecto(actor: Actor, id: number, d: Record<string, unknown>): Promise<Proyecto> {
  exigir(actor, "proyectos:escribir");
  const antes = await proyectoPorId(null, id);
  const nombre = "nombre" in d ? textoLibre(d.nombre, "nombre", 200) : antes.nombre;
  if (!nombre) throw new ErrorCrm(400, "campo_requerido", "El nombre no puede quedar vacío.", "nombre");
  const estado = "estado" in d ? uno(d.estado, ESTADOS_PROYECTO, "estado") : antes.estado;
  const responsable = "responsable_id" in d ? await responsableValido(d.responsable_id) : antes.responsable_id;
  const instancia = "instancia_url" in d ? url(d.instancia_url) : antes.instancia_url;
  const notas = "notas" in d ? textoLibre(d.notas, "notas") : antes.notas;
  const plantilla = "plantilla" in d ? plantillaValida(d.plantilla) : null;
  if (plantilla && d.arranque_id) throw new ErrorCrm(400, "campo_invalido", "Elige uno: arranque_id o plantilla.", "plantilla");
  if ((plantilla || d.arranque_id) && antes.arranque_id) throw new ErrorCrm(409, "arranque_ocupado", "Este proyecto ya tiene arranque.", "arranque_id");

  await sql`
    UPDATE crm_proyectos SET nombre = ${nombre}, estado = ${estado}, responsable_id = ${responsable}, instancia_url = ${instancia},
      notas = ${notas}, estado_at = CASE WHEN estado = ${estado} THEN estado_at ELSE NOW() END, updated_at = NOW()
    WHERE id = ${id}`;
  if (d.arranque_id) await enlazarArranque(id, d.arranque_id);
  else if (plantilla) await nuevoArranque(id, plantilla, antes.persona ?? nombre, antes.empresa);
  const despues = (await porId(id))!;
  await auditar(actor, "editar", "proyecto", id, antes, despues);
  return despues;
}

/** Arranques con su avance; `sueltos` deja solo los que no están en ningún proyecto (los de antes del CRM). */
export async function listarArranques(actor: Actor, f: { sueltos?: boolean } = {}): Promise<ResumenArranque[]> {
  exigir(actor, "proyectos:leer");
  await asegurarArranques();
  const r = await sql<Arranque & { proyecto_id: number | null }>`
    SELECT a.*, p.id AS proyecto_id FROM arranques a LEFT JOIN crm_proyectos p ON p.arranque_id = a.id
    WHERE (NOT ${!!f.sueltos} OR p.id IS NULL)
    ORDER BY a.created_at DESC, a.id DESC LIMIT 500`;
  return r.rows.map(resumen);
}

/**
 * Al ganar una oportunidad nace su proyecto con el arranque del producto.
 * Idempotente: el índice único por oportunidad decide quién lo crea, y solo
 * quien lo creó crea el arranque, así ganar dos veces (o dos a la vez) no
 * duplica nada. Un producto sin plantilla de arranque deja el proyecto sin
 * formulario; sin producto, se asume ServiNomic.
 */
export async function proyectoDesdeGanada(actor: Actor | null, oportunidadId: number): Promise<Proyecto | null> {
  const o = await oportunidadPorId(oportunidadId);
  if (!o || o.etapa !== "ganado") return null;
  const propio = (o as { producto_id?: number | null }).producto_id ?? null;
  const prod = propio ? (await sql<{ id: number; nombre: string }>`SELECT id, nombre FROM crm_productos WHERE id = ${propio}`).rows[0] : null;
  const productoId = prod?.id ?? (await productoPorNombre("ServiNomic"))?.id ?? null;
  const plantilla = prod
    ? (Object.values(PLANTILLAS).find((p) => p.producto.toLowerCase() === prod.nombre.toLowerCase())?.id ?? null)
    : "servinomic";
  const responsable = o.responsable_id ?? (actor?.usuario.tipo === "humano" ? actor.usuario.id : null);
  const s = await sql<{ id: number }>`SELECT id FROM crm_suscripciones WHERE oportunidad_id = ${oportunidadId}`;
  const nombre = o.empresa ?? o.persona ?? o.titulo;

  const r = await sql<{ id: number }>`
    INSERT INTO crm_proyectos (nombre, empresa_id, persona_id, oportunidad_id, producto_id, suscripcion_id, responsable_id, creado_por)
    VALUES (${nombre}, ${o.empresa_id}, ${o.persona_id}, ${oportunidadId}, ${productoId}, ${s.rows[0]?.id ?? null}, ${responsable},
      ${actor?.usuario.id ?? null})
    ON CONFLICT (oportunidad_id) WHERE oportunidad_id IS NOT NULL DO NOTHING
    RETURNING id`;
  if (!r.rows[0]) {
    const previo = await sql<{ id: number }>`SELECT id FROM crm_proyectos WHERE oportunidad_id = ${oportunidadId}`;
    return porId(previo.rows[0].id);
  }
  const id = r.rows[0].id;
  if (plantilla) await nuevoArranque(id, plantilla, o.persona ?? nombre, o.empresa);
  const p = (await porId(id))!;
  await auditar(actor, "crear", "proyecto", id, null, p);
  return p;
}

// ── Incidencias, soporte y deploys ───────────────────────────────────────────

async function incidenciaPorId(id: number): Promise<Incidencia | null> {
  const r = await sql<Incidencia>`
    SELECT i.*, p.nombre AS proyecto, u.nombre AS asignada
    FROM crm_incidencias i JOIN crm_proyectos p ON p.id = i.proyecto_id LEFT JOIN crm_usuarios u ON u.id = i.asignada_a
    WHERE i.id = ${id}`;
  return r.rows[0] ?? null;
}

/** Sin estado, las abiertas; `todas` trae también las resueltas y los deploys. */
export async function listarIncidencias(actor: Actor, f: { estado?: string | null; proyectoId?: number | null } = {}): Promise<Incidencia[]> {
  exigir(actor, "proyectos:leer");
  const estado = f.estado === "todas" ? null : uno(f.estado ?? "abierta", ["abierta", "resuelta"] as const, "estado");
  const r = await sql<Incidencia>`
    SELECT i.*, p.nombre AS proyecto, u.nombre AS asignada
    FROM crm_incidencias i JOIN crm_proyectos p ON p.id = i.proyecto_id LEFT JOIN crm_usuarios u ON u.id = i.asignada_a
    WHERE (${estado}::text IS NULL OR i.estado = ${estado}) AND (${f.proyectoId ?? null}::int IS NULL OR i.proyecto_id = ${f.proyectoId ?? null})
    ORDER BY i.created_at DESC, i.id DESC LIMIT 500`;
  return r.rows;
}

export async function crearIncidencia(
  actor: Actor,
  proyectoId: number,
  d: { tipo?: unknown; titulo?: unknown; detalle?: unknown; severidad?: unknown; asignadaA?: unknown },
): Promise<Incidencia> {
  exigir(actor, "proyectos:escribir");
  await proyectoPorId(null, proyectoId);
  const tipo = uno(d.tipo ?? "incidencia", TIPOS_INCIDENCIA, "tipo");
  const titulo = textoLibre(d.titulo, "titulo", 200);
  if (!titulo) throw new ErrorCrm(400, "campo_requerido", "Falta el título: qué pasó o qué se desplegó.", "titulo");
  const severidad = uno(d.severidad ?? "media", SEVERIDADES, "severidad");
  const detalle = textoLibre(d.detalle, "detalle");
  const asignada = (await responsableValido(d.asignadaA)) ?? null;
  // Un deploy es un registro de lo que se hizo: nace resuelto.
  const deploy = tipo === "deploy";
  const r = await sql<{ id: number }>`
    INSERT INTO crm_incidencias (proyecto_id, tipo, titulo, detalle, severidad, estado, asignada_a, abierta_por, resuelta_at)
    VALUES (${proyectoId}, ${tipo}, ${titulo}, ${detalle}, ${severidad}, ${deploy ? "resuelta" : "abierta"}, ${asignada},
      ${actor.usuario.id}, ${deploy ? new Date().toISOString() : null})
    RETURNING id`;
  await sql`UPDATE crm_proyectos SET updated_at = NOW() WHERE id = ${proyectoId}`;
  const i = (await incidenciaPorId(r.rows[0].id))!;
  await auditar(actor, "crear", "incidencia", i.id, null, i);
  return i;
}

/** Resolver pide la resolución (qué se hizo); reabrir la borra. Un deploy no se reabre. */
export async function cambiarIncidencia(
  actor: Actor,
  id: number,
  d: { estado?: unknown; resolucion?: unknown; severidad?: unknown; asignadaA?: unknown },
): Promise<Incidencia> {
  exigir(actor, "proyectos:escribir");
  const antes = await incidenciaPorId(id);
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay incidencia ${id}.`);
  const estado = d.estado === undefined ? antes.estado : uno(d.estado, ["abierta", "resuelta"] as const, "estado");
  if (antes.tipo === "deploy" && estado === "abierta") throw new ErrorCrm(400, "regla_incidencia", "Un deploy es un registro: no se reabre. Abre una incidencia si algo falló.", "estado");
  let resolucion = d.resolucion === undefined ? antes.resolucion : textoLibre(d.resolucion, "resolucion");
  if (estado === "resuelta" && antes.estado === "abierta" && !resolucion)
    throw new ErrorCrm(400, "campo_requerido", "Para resolverla escribe qué se hizo (resolucion).", "resolucion");
  if (estado === "abierta") resolucion = null;
  const severidad = d.severidad === undefined ? antes.severidad : uno(d.severidad, SEVERIDADES, "severidad");
  const asignada = d.asignadaA === undefined ? antes.asignada_a : await responsableValido(d.asignadaA);
  const resueltaAt = estado === "resuelta" ? (antes.resuelta_at ?? new Date().toISOString()) : null;
  await sql`
    UPDATE crm_incidencias SET estado = ${estado}, resolucion = ${resolucion}, severidad = ${severidad}, asignada_a = ${asignada},
      resuelta_at = ${resueltaAt}
    WHERE id = ${id}`;
  await sql`UPDATE crm_proyectos SET updated_at = NOW() WHERE id = ${antes.proyecto_id}`;
  const despues = (await incidenciaPorId(id))!;
  await auditar(actor, "editar", "incidencia", id, antes, despues);
  return despues;
}
