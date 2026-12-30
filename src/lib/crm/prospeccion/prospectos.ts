import { sql } from "@/lib/db";
import { type Actor, ErrorCrm } from "../actor";
import { auditar } from "../auditoria";
import { exigir, puede } from "../guardia";
import { crearOportunidad } from "../oportunidades";
import { crearPersona } from "../personas";
import { guardarConversacion } from "./conversacion";
import { CIUDADES } from "./mapas";
import { dominioPropio, noContactar } from "./no-contactar";
import { esProducto, PRODUCTOS, productoDe } from "./productos";

/**
 * Prospectos: empresas que el agente encontró. Cada una va por uno de dos
 * caminos: el teléfono (asignada a un vendedor, ver llamadas.ts y reparto.ts) o
 * el correo escrito. Una empresa asignada nunca recibe además el correo. Cuando
 * responde con interés, por cualquiera de los dos, nace la oportunidad.
 */
export type Prospecto = {
  id: number;
  producto: string;
  dominio: string | null;
  url: string | null;
  nombre: string;
  ciudad: string;
  categoria: string | null;
  telefono: string | null;
  calificacion: string | null;
  resenas: number;
  correo: string | null;
  puntos: number | null;
  razones: string[];
  resumen: string | null;
  asunto: string | null;
  cuerpo: string | null;
  estado: "nuevo" | "listo" | "contactado" | "respondio" | "descartado";
  motivo: string | null;
  asignado_a: number | null;
  asignado: string | null;
  plazo_desde: string | null;
  no_contesta: number;
  reasignado: number;
  contactado_por: number | null;
  contactado: string | null;
  contactado_at: string | null;
  insistido_at: string | null;
  aprobado_at: string | null;
  oportunidad_id: number | null;
};

/** `envio` es el último correo que intentó el sistema; `respuesta`, lo último que contestaron. */
export type ProspectoEnLista = Prospecto & {
  envio: "enviado" | "fallo" | null;
  envio_error: string | null;
  respuesta: string | null;
  respuesta_at: string | null;
};

export const DIAS_PARA_INSISTIR = 5;
export const VISTAS = { llamar: "Para llamar", listo: "Por enviar", contactado: "Esperando respuesta", respondio: "Interesados", descartado: "Descartados" } as const;
export type Vista = keyof typeof VISTAS;
export const esVista = (v: unknown): v is Vista => typeof v === "string" && Object.hasOwn(VISTAS, v);

/** Quien no reparte (el vendedor) solo ve y toca las empresas que son suyas. */
const veTodo = (actor: Actor) => puede(actor, "ventas:asignar");

export async function listarProspectos(actor: Actor, vista: Vista, f: { producto?: string | null; limite?: number } = {}): Promise<ProspectoEnLista[]> {
  exigir(actor, "ventas:leer");
  const r = await sql<ProspectoEnLista>`
    SELECT p.*, u.nombre AS contactado, a.nombre AS asignado,
      CASE WHEN f.id IS NULL THEN NULL WHEN f.error IS NULL THEN 'enviado' ELSE 'fallo' END AS envio, f.error AS envio_error, r.texto AS respuesta, r.recibido_at AS respuesta_at
    FROM crm_prospectos p LEFT JOIN crm_usuarios u ON u.id = p.contactado_por LEFT JOIN crm_usuarios a ON a.id = p.asignado_a
      LEFT JOIN LATERAL (SELECT id, error FROM crm_correos_frios WHERE prospecto_id = p.id ORDER BY id DESC LIMIT 1) f ON TRUE
      LEFT JOIN LATERAL (SELECT texto, recibido_at FROM crm_correo_respuestas WHERE prospecto_id = p.id AND clase IS DISTINCT FROM 'automatica' ORDER BY recibido_at DESC, id DESC LIMIT 1) r ON TRUE
    WHERE p.estado = ${vista === "llamar" ? "listo" : vista}
      AND (${vista} <> 'llamar' OR p.asignado_a IS NOT NULL)
      AND (${vista} <> 'listo' OR (p.asignado_a IS NULL AND p.asunto IS NOT NULL))
      AND (${veTodo(actor)}::boolean OR p.asignado_a = ${actor.usuario.id} OR p.contactado_por = ${actor.usuario.id})
      AND (${f.producto ?? null}::text IS NULL OR p.producto = ${f.producto ?? null})
    ORDER BY CASE WHEN ${vista} = 'contactado' THEN COALESCE(p.insistido_at, p.contactado_at) WHEN ${vista} = 'llamar' THEN p.plazo_desde END ASC,
      CASE WHEN ${vista} IN ('listo', 'llamar') THEN p.puntos END DESC, p.updated_at DESC, p.id
    LIMIT ${Math.min(Math.max(f.limite ?? 60, 1), 200)}`;
  return r.rows;
}

/** Cuántas hay en cada vista, y en `sin_repartir` las que esperan un vendedor. */
export async function contarProspectos(actor: Actor): Promise<Record<string, number>> {
  exigir(actor, "ventas:leer");
  const r = await sql<{ vista: string; n: number }>`
    SELECT CASE WHEN estado <> 'listo' THEN estado WHEN asignado_a IS NOT NULL THEN 'llamar' WHEN asunto IS NOT NULL THEN 'listo' ELSE 'sin_repartir' END AS vista, COUNT(*)::int AS n
    FROM crm_prospectos WHERE ${veTodo(actor)}::boolean OR asignado_a = ${actor.usuario.id} OR contactado_por = ${actor.usuario.id} GROUP BY 1`;
  return Object.fromEntries(r.rows.map((x) => [x.vista, x.n]));
}

const leer = async (id: number): Promise<Prospecto | undefined> => (await sql<Prospecto>`
  SELECT p.*, u.nombre AS contactado, a.nombre AS asignado
  FROM crm_prospectos p LEFT JOIN crm_usuarios u ON u.id = p.contactado_por LEFT JOIN crm_usuarios a ON a.id = p.asignado_a WHERE p.id = ${id}`).rows[0];

export async function porId(actor: Actor, id: number): Promise<Prospecto> {
  const p = await leer(id);
  if (!p || !(veTodo(actor) || p.asignado_a === actor.usuario.id || p.contactado_por === actor.usuario.id)) throw new ErrorCrm(404, "no_existe", `No hay prospecto ${id}.`);
  return p;
}

export const yaCambio = () => new ErrorCrm(409, "ya_cambio", "Ese prospecto ya cambió de estado. Recarga la página.");

export async function editarProspecto(actor: Actor, id: number, d: { asunto: string; cuerpo: string }): Promise<Prospecto> {
  exigir(actor, "ventas:escribir");
  const antes = await porId(actor, id);
  const r = await sql`UPDATE crm_prospectos SET asunto = ${d.asunto}, cuerpo = ${d.cuerpo}, aprobado_por = NULL, aprobado_at = NULL, updated_at = NOW()
    WHERE id = ${id} AND estado = 'listo' AND asignado_a IS NULL RETURNING id`;
  if (!r.rows[0]) throw yaCambio();
  const p = await porId(actor, id);
  await auditar(actor, "editar", "prospecto", id, antes, p);
  return p;
}

/** Por qué el sistema no les escribirá aunque se apruebe. Las mismas condiciones con que `envio.ts` elige el primero. */
export async function soloAMano(ids: number[]): Promise<Map<number, string>> {
  const r = await sql<{ id: number; motivo: string | null }>`
    SELECT p.id, CASE
      WHEN EXISTS (SELECT 1 FROM crm_correos_frios f WHERE f.prospecto_id = p.id) THEN 'El envío falló y pudo haber salido: el sistema no lo repite.'
      WHEN EXISTS (SELECT 1 FROM crm_correos_frios f WHERE lower(f.para) = lower(p.correo)) THEN 'El sistema ya escribió a esa dirección por otra empresa.'
      WHEN EXISTS (SELECT 1 FROM crm_personas c WHERE lower(c.correo) = lower(p.correo)) THEN 'Esa dirección ya es de un contacto del CRM.' END AS motivo
    FROM crm_prospectos p WHERE p.id = ANY(${ids}::int[])`;
  return new Map(r.rows.flatMap((x) => (x.motivo ? [[x.id, x.motivo]] : [])));
}

/** Una persona leyó el correo y deja que el sistema lo envíe. Si alguien lo edita después, hay que aprobarlo otra vez. */
export async function aprobarCorreo(actor: Actor, id: number): Promise<Prospecto> {
  exigir(actor, "aprobaciones:decidir");
  const antes = await porId(actor, id);
  if (productoDe(antes.producto)?.soloLlamada) throw new ErrorCrm(409, "solo_llamada", "A estas empresas solo se las llama.");
  const freno = (await soloAMano([id])).get(id);
  if (freno) throw new ErrorCrm(409, "solo_a_mano", freno);
  const r = await sql`
    UPDATE crm_prospectos SET aprobado_por = ${actor.usuario.id}, aprobado_at = NOW(), updated_at = NOW()
    WHERE id = ${id} AND estado = 'listo' AND asignado_a IS NULL AND correo IS NOT NULL AND asunto IS NOT NULL AND cuerpo IS NOT NULL AND aprobado_at IS NULL RETURNING id`;
  if (!r.rows[0]) throw yaCambio();
  const p = await porId(actor, id);
  await auditar(actor, "aprobar", "prospecto", id, antes, p);
  return p;
}

/** «Ya lo envié»: el primer correo o, pasados cinco días sin respuesta, el segundo. No hay tercero. */
export async function marcarEnviado(actor: Actor, id: number): Promise<Prospecto> {
  exigir(actor, "ventas:escribir");
  const antes = await porId(actor, id);
  if ((await sql`SELECT 1 FROM crm_correos_frios WHERE prospecto_id = ${id} AND error IS NULL`).rows[0]) throw new ErrorCrm(409, "lo_lleva_el_sistema", "A esta empresa le escribe el sistema: él mismo envía el segundo correo.");
  const r = antes.estado === "listo"
    ? await sql`
        UPDATE crm_prospectos SET estado = 'contactado', contactado_por = ${actor.usuario.id}, contactado_at = NOW(), updated_at = NOW()
        WHERE id = ${id} AND estado = 'listo' AND asignado_a IS NULL AND asunto IS NOT NULL RETURNING id`
    : await sql`
        UPDATE crm_prospectos SET insistido_at = NOW(), updated_at = NOW()
        WHERE id = ${id} AND estado = 'contactado' AND insistido_at IS NULL AND contactado_at < NOW() - make_interval(days => ${DIAS_PARA_INSISTIR}) RETURNING id`;
  if (!r.rows[0]) throw antes.estado === "contactado" ? new ErrorCrm(409, "no_insistir", `Solo hay un segundo correo, a los ${DIAS_PARA_INSISTIR} días del primero.`) : yaCambio();
  const p = await porId(actor, id);
  await auditar(actor, "enviar", "prospecto", id, antes, p);
  return p;
}

export async function descartarProspecto(actor: Actor, id: number, motivo: string | null): Promise<Prospecto> {
  exigir(actor, "ventas:escribir");
  const antes = await porId(actor, id);
  // Una asignada se descarta respondiendo la llamada: su motivo es lo que corrige la búsqueda.
  const r = await sql`
    UPDATE crm_prospectos SET estado = 'descartado', motivo = ${motivo || "Descartado por el equipo"}, updated_at = NOW()
    WHERE id = ${id} AND (estado = 'contactado' OR (estado = 'listo' AND asignado_a IS NULL)) RETURNING id`;
  if (!r.rows[0]) throw yaCambio();
  // Ya se le había escrito: que otra búsqueda no la vuelva a traer.
  if (antes.estado === "contactado") await noContactar([antes.correo, dominioPropio(antes.correo), antes.dominio], motivo || "Descartado por el equipo");
  const p = await porId(actor, id);
  await auditar(actor, "descartar", "prospecto", id, antes, p);
  return p;
}

/** Contestó el correo con interés: responderle es el próximo paso, para hoy. */
export async function prospectoRespondio(actor: Actor, id: number): Promise<Prospecto> {
  const antes = await porId(actor, id);
  if (antes.estado !== "contactado") throw yaCambio();
  return pasarAVentas(actor, antes, { etapa: "con_correo", proximoPaso: "Responder su correo y proponer la llamada", responsableId: actor.usuario.id });
}

/** La empresa mostró interés: pasa a Contactos y a Ventas a nombre de su responsable. */
export async function pasarAVentas(actor: Actor, antes: Prospecto, d: { etapa: "nuevo" | "con_correo"; proximoPaso: string; responsableId: number }): Promise<Prospecto> {
  exigir(actor, "ventas:escribir");
  exigir(actor, "contactos:escribir");
  const { id } = antes;
  const tomado = await sql`
    UPDATE crm_prospectos SET estado = 'respondio', updated_at = NOW()
    WHERE id = ${id} AND estado = ${antes.estado} AND asignado_a IS NOT DISTINCT FROM ${antes.asignado_a}::int RETURNING id`;
  if (!tomado.rows[0]) throw yaCambio();
  try {
    // Solo un celular (+57 3…) sirve de WhatsApp; un fijo va en las notas.
    const celular = /^\+573\d{9}$/.test(antes.telefono ?? "") ? antes.telefono!.slice(1) : null;
    const existente = (await sql<{ id: number; empresa_id: number | null }>`
      SELECT id, empresa_id FROM crm_personas
      WHERE (lower(correo) = ${antes.correo?.toLowerCase() ?? null} OR whatsapp = ${celular}) AND fusionada_en IS NULL ORDER BY id LIMIT 1`).rows[0];
    const persona = existente ?? (await crearPersona(actor, {
      nombre: antes.nombre, correo: antes.correo, whatsapp: celular, empresa: antes.nombre, origen: "prospeccion",
      notas: [antes.resumen, antes.telefono && !celular && `Teléfono en Google: ${antes.telefono}`, antes.url].filter(Boolean).join("\n"),
    }));
    const producto = productoDe(antes.producto)?.nombre ?? antes.producto;
    const o = await crearOportunidad(actor, {
      titulo: `${producto} para ${antes.nombre}`, producto, personaId: persona.id, empresaId: persona.empresa_id, etapa: d.etapa, responsableId: d.responsableId,
      proximoPaso: d.proximoPaso, proximoPasoAt: new Date().toISOString(), origen: "prospeccion", claveLegado: `prospecto:${id}`,
    });
    await sql`UPDATE crm_prospectos SET persona_id = ${persona.id}, oportunidad_id = ${o.id} WHERE id = ${id}`;
    await guardarConversacion(id);
  } catch (e) {
    await sql`UPDATE crm_prospectos SET estado = ${antes.estado} WHERE id = ${id} AND oportunidad_id IS NULL`;
    throw e;
  }
  const p = (await leer(id))!;
  await auditar(actor, "responder", "prospecto", id, antes, p);
  return p;
}

export type Busqueda = {
  id: number;
  producto: string;
  que: string;
  ciudad: string;
  ubicacion: number;
  activa: boolean;
  ultima_at: string | null;
  costo_usd: string;
  encontrados: number;
  contactados: number;
  respondieron: number;
};

export async function listarBusquedas(actor: Actor): Promise<Busqueda[]> {
  exigir(actor, "ventas:leer");
  const r = await sql<Busqueda>`
    SELECT b.*, COUNT(p.id)::int AS encontrados,
      COUNT(p.id) FILTER (WHERE p.contactado_at IS NOT NULL OR EXISTS (SELECT 1 FROM crm_prospecto_llamadas l WHERE l.prospecto_id = p.id))::int AS contactados,
      COUNT(p.oportunidad_id)::int AS respondieron
    FROM crm_busquedas b LEFT JOIN crm_prospectos p ON p.busqueda_id = b.id
    GROUP BY b.id ORDER BY b.activa DESC, b.producto DESC, b.id`;
  return r.rows;
}

export async function crearBusqueda(actor: Actor, d: { producto: string; que: string; ciudad: string }): Promise<{ id: number }> {
  exigir(actor, "ventas:escribir");
  if (!esProducto(d.producto)) throw new ErrorCrm(400, "campo_invalido", `Producto: ${Object.keys(PRODUCTOS).join(", ")}.`, "producto");
  const ubicacion = Object.hasOwn(CIUDADES, d.ciudad) ? CIUDADES[d.ciudad] : null;
  if (!ubicacion) throw new ErrorCrm(400, "campo_invalido", `Ciudad: ${Object.keys(CIUDADES).join(", ")}.`, "ciudad");
  const que = d.que.toLowerCase().replace(/\s+/g, " ");
  const r = await sql<{ id: number }>`
    INSERT INTO crm_busquedas (producto, que, ciudad, ubicacion) VALUES (${d.producto}, ${que}, ${d.ciudad}, ${ubicacion}) ON CONFLICT DO NOTHING RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(409, "ya_existe", "Esa búsqueda ya está en la lista.");
  await auditar(actor, "crear", "busqueda", r.rows[0].id, null, { ...d, que });
  return r.rows[0];
}

export async function activarBusqueda(actor: Actor, id: number, activa: boolean): Promise<void> {
  exigir(actor, "ventas:escribir");
  const r = await sql`UPDATE crm_busquedas SET activa = ${activa} WHERE id = ${id} RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(404, "no_existe", `No hay búsqueda ${id}.`);
  await auditar(actor, "editar", "busqueda", id, { activa: !activa }, { activa });
}
