import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { envolver, escapar } from "@/lib/delegar/correos/enviar";
import { type Actor, ErrorCrm } from "./actor";
import { auditar } from "./auditoria";
import { GUIA_CLIENTES, GUIA_VENTA } from "./etapas-guia";
import { exigir } from "./guardia";
import { crearOportunidad } from "./oportunidades";
import { crearPersona, personaPorId } from "./personas";
import { rellenar } from "./plantilla-texto";
export { rellenar } from "./plantilla-texto";
import { resend } from "./resend";

/**
 * Mensajes del CRM por correo (8-dic-2026, spec-vendedor §4): quien vende
 * escribe 1:1 desde la ficha; la respuesta del cliente vuelve al mismo hilo.
 *
 * - Sale de Resend con el remitente de quien escribe si su correo es de
 *   calidev.dev (dominio verificado: cualquier dirección sirve), si no, con
 *   el genérico. Reply-To: `r+<hilo>@CORREO_RESPUESTAS_DOMINIO` cuando el
 *   subdominio de respuestas está configurado; mientras no, al remitente.
 * - Con baja del tipo del correo (comercial o servicio), 409 para todos,
 *   también para Victor. Todo correo comercial lleva enlace de baja y la
 *   cabecera List-Unsubscribe de un clic.
 * - El mensaje se guarda ANTES de enviar: si Resend falla queda «fallo» en el
 *   historial con el error, nunca se pierde lo escrito.
 */
export const CATEGORIAS = ["comercial", "servicio"] as const;
export type Categoria = (typeof CATEGORIAS)[number];
export const TIPOS_BAJA = ["comercial", "servicio", "whatsapp"] as const;
export type TipoBaja = (typeof TIPOS_BAJA)[number];

export type Mensaje = {
  id: number;
  canal: "correo" | "whatsapp";
  sentido: "saliente" | "entrante";
  categoria: Categoria;
  persona_id: number;
  oportunidad_id: number | null;
  autor_id: number | null;
  autor: string | null;
  hilo: string;
  de: string | null;
  para: string | null;
  asunto: string | null;
  cuerpo: string;
  plantilla_id: number | null;
  estado: "enviando" | "enviado" | "fallo" | "recibido";
  error: string | null;
  proveedor_id: string | null;
  /** El flujo de agente que lo envió solo (ola 4); null = lo escribió una persona. */
  flujo: string | null;
  /** Solo WhatsApp: cuándo le llegó y cuándo lo leyó. */
  entregado_at: string | null;
  leido_at: string | null;
  created_at: string;
};

const SITIO = () => process.env.NEXT_PUBLIC_SITE_URL || "https://calidev.dev";
const esCorreo = (v: string) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v);

/* ---------- Bajas ---------- */

function secretoBaja(): Buffer {
  const s = process.env.CRM_JWT_SECRET;
  if (!s || s.length < 32) throw new Error("Falta CRM_JWT_SECRET para los enlaces de baja.");
  return Buffer.from(s);
}
const firmaBaja = (id: number) => createHmac("sha256", secretoBaja()).update(`baja:${id}`).digest("base64url").slice(0, 22);

/** Token del enlace de baja: el id de la persona y una firma (no se puede dar de baja a otro cambiando el número). */
export const tokenBaja = (personaId: number) => `${personaId}.${firmaBaja(personaId)}`;
export const enlaceBaja = (personaId: number) => `${SITIO()}/baja/${tokenBaja(personaId)}`;

export function personaDeToken(token: string): number | null {
  const [a, f] = String(token).split(".");
  const id = Number(a);
  if (!Number.isInteger(id) || id <= 0 || !f) return null;
  const esperada = Buffer.from(firmaBaja(id));
  const dada = Buffer.from(f);
  return dada.length === esperada.length && timingSafeEqual(dada, esperada) ? id : null;
}

/** Marca la baja (la fecha de la primera se conserva; en WhatsApp vale la última, porque si vuelve a escribir se le contesta). `actor` null = la pidió la persona. */
export async function marcarBaja(actor: Actor | null, personaId: number, tipo: TipoBaja, origen: string): Promise<void> {
  if (actor) exigir(actor, "contactos:escribir");
  if (!(TIPOS_BAJA as readonly string[]).includes(tipo)) throw new ErrorCrm(400, "campo_invalido", `tipo: ${TIPOS_BAJA.join(", ")}.`, "tipo");
  const o = origen.slice(0, 200);
  const r =
    tipo === "comercial" ? await sql`UPDATE crm_personas SET baja_comercial_at = COALESCE(baja_comercial_at, NOW()), baja_origen = ${o}, updated_at = NOW() WHERE id = ${personaId} RETURNING id`
    : tipo === "servicio" ? await sql`UPDATE crm_personas SET baja_servicio_at = COALESCE(baja_servicio_at, NOW()), baja_origen = ${o}, updated_at = NOW() WHERE id = ${personaId} RETURNING id`
    : await sql`UPDATE crm_personas SET baja_whatsapp_at = NOW(), baja_origen = ${o}, updated_at = NOW() WHERE id = ${personaId} RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(404, "no_existe", `No hay persona ${personaId}.`);
  await auditar(actor, "baja", "persona", personaId, null, { tipo, origen: o });
}

/** Quitar una baja es raro (la persona lo pidió por otra vía): solo el dueño, con motivo. */
export async function quitarBaja(actor: Actor, personaId: number, tipo: TipoBaja, motivo: unknown): Promise<void> {
  exigir(actor, "usuarios:gestionar");
  const m = typeof motivo === "string" ? motivo.trim().slice(0, 300) : "";
  if (!m) throw new ErrorCrm(400, "campo_requerido", "Di por qué se quita la baja (p. ej. «nos volvió a escribir pidiendo info»).", "motivo");
  if (!(TIPOS_BAJA as readonly string[]).includes(tipo)) throw new ErrorCrm(400, "campo_invalido", `tipo: ${TIPOS_BAJA.join(", ")}.`, "tipo");
  const r =
    tipo === "comercial" ? await sql`UPDATE crm_personas SET baja_comercial_at = NULL, updated_at = NOW() WHERE id = ${personaId} RETURNING id`
    : tipo === "servicio" ? await sql`UPDATE crm_personas SET baja_servicio_at = NULL, updated_at = NOW() WHERE id = ${personaId} RETURNING id`
    : await sql`UPDATE crm_personas SET baja_whatsapp_at = NULL, updated_at = NOW() WHERE id = ${personaId} RETURNING id`;
  if (!r.rows[0]) throw new ErrorCrm(404, "no_existe", `No hay persona ${personaId}.`);
  await auditar(actor, "quitar_baja", "persona", personaId, { tipo }, { motivo: m });
}

async function bajasDe(personaId: number) {
  return (await sql<{ baja_comercial_at: string | null; baja_servicio_at: string | null; baja_whatsapp_at: string | null }>`
    SELECT baja_comercial_at, baja_servicio_at, baja_whatsapp_at FROM crm_personas WHERE id = ${personaId}`).rows[0];
}

/* ---------- Plantillas ---------- */

export type Plantilla = {
  id: number;
  clave: string | null;
  canal: "correo" | "whatsapp";
  categoria: Categoria;
  nombre: string;
  etapa: string | null;
  asunto: string | null;
  cuerpo: string;
  activa: boolean;
  updated_at: string;
};

const ASUNTOS: Record<string, string> = {
  nuevo: "Gracias por escribirnos",
  con_correo: "Tu llamada con Calidev",
  llamada1_hecha: "Gracias por la llamada",
  llamada2_hecha: "Propuesta para {empresa}",
  propuesta: "¿Pudiste ver la propuesta?",
  sin_arrancar: "Bienvenido a Calidev",
  montando: "Avance de la semana en {empresa}",
  sin_uso: "¿Hacemos juntos el primer registro?",
  activo: "Un mes con la app",
};

/** Siembra una vez por proceso las plantillas de correo con los mensajes sugeridos de cada etapa; lo editado no se pisa. */
let sembradas: Promise<void> | null = null;
const sembrarPlantillas = () => (sembradas ??= sembrar().catch((e) => { sembradas = null; throw e; }));
async function sembrar(): Promise<void> {
  const filas: [string, Categoria, string, string][] = [];
  for (const [etapa, g] of Object.entries(GUIA_VENTA)) if (g?.mensaje) filas.push([`venta:${etapa}`, "comercial", etapa, g.mensaje]);
  for (const [etapa, g] of Object.entries(GUIA_CLIENTES)) if (g.mensaje) filas.push([`cliente:${etapa}`, "servicio", etapa, g.mensaje]);
  for (const [clave, categoria, etapa, cuerpo] of filas) {
    await sql`
      INSERT INTO crm_plantillas (clave, canal, categoria, nombre, etapa, asunto, cuerpo)
      VALUES (${clave}, 'correo', ${categoria}, ${`${categoria === "comercial" ? "Venta" : "Cliente"} · ${etapa.replaceAll("_", " ")}`}, ${etapa},
        ${ASUNTOS[etapa] ?? "Calidev · {empresa}"}, ${cuerpo})
      ON CONFLICT (clave) DO NOTHING`;
  }
}

export async function listarPlantillas(actor: Actor, f: { canal?: string | null; todas?: boolean } = {}): Promise<Plantilla[]> {
  exigir(actor, "contactos:leer");
  await sembrarPlantillas();
  const r = await sql<Plantilla>`
    SELECT id, clave, canal, categoria, nombre, etapa, asunto, cuerpo, activa, updated_at FROM crm_plantillas
    WHERE (${f.canal ?? null}::text IS NULL OR canal = ${f.canal ?? null}) AND (${!!f.todas} OR activa)
    ORDER BY categoria, id`;
  return r.rows;
}

function datosPlantilla(d: Record<string, unknown>, parcial: boolean) {
  const t = (k: string, max: number, req: boolean) => {
    if (!(k in d) && parcial) return undefined;
    const v = typeof d[k] === "string" ? (d[k] as string).trim().slice(0, max) : "";
    if (!v && req) throw new ErrorCrm(400, "campo_requerido", `Falta ${k}.`, k);
    return v || null;
  };
  const categoria = d.categoria === undefined && parcial ? undefined : String(d.categoria ?? "comercial");
  if (categoria !== undefined && !(CATEGORIAS as readonly string[]).includes(categoria)) throw new ErrorCrm(400, "campo_invalido", "categoria: comercial o servicio.", "categoria");
  return { nombre: t("nombre", 120, true), asunto: t("asunto", 200, true), cuerpo: t("cuerpo", 5000, true), etapa: t("etapa", 40, false), categoria };
}

export async function crearPlantilla(actor: Actor, d: Record<string, unknown>): Promise<Plantilla> {
  exigir(actor, "plantillas:editar");
  const v = datosPlantilla(d, false);
  const r = await sql<{ id: number }>`
    INSERT INTO crm_plantillas (canal, categoria, nombre, etapa, asunto, cuerpo, creado_por)
    VALUES ('correo', ${v.categoria!}, ${v.nombre}, ${v.etapa}, ${v.asunto}, ${v.cuerpo}, ${actor.usuario.id}) RETURNING id`;
  const p = (await sql<Plantilla>`SELECT * FROM crm_plantillas WHERE id = ${r.rows[0].id}`).rows[0];
  await auditar(actor, "crear", "plantilla", p.id, null, p);
  return p;
}

export async function editarPlantilla(actor: Actor, id: number, d: Record<string, unknown>): Promise<Plantilla> {
  exigir(actor, "plantillas:editar");
  const antes = (await sql<Plantilla>`SELECT * FROM crm_plantillas WHERE id = ${id}`).rows[0];
  if (!antes) throw new ErrorCrm(404, "no_existe", `No hay plantilla ${id}.`);
  const v = datosPlantilla(d, true);
  if ("activa" in d && typeof d.activa !== "boolean") throw new ErrorCrm(400, "campo_invalido", "activa: true o false.", "activa");
  await sql`
    UPDATE crm_plantillas SET nombre = ${v.nombre ?? antes.nombre}, asunto = ${v.asunto ?? antes.asunto}, cuerpo = ${v.cuerpo ?? antes.cuerpo},
      etapa = ${"etapa" in d ? v.etapa ?? null : antes.etapa}, categoria = ${v.categoria ?? antes.categoria},
      activa = ${"activa" in d ? (d.activa as boolean) : antes.activa}, updated_at = NOW()
    WHERE id = ${id}`;
  const despues = (await sql<Plantilla>`SELECT * FROM crm_plantillas WHERE id = ${id}`).rows[0];
  await auditar(actor, "editar", "plantilla", id, antes, despues);
  return despues;
}

/* ---------- Envío ---------- */

const DOMINIO_PROPIO = "@calidev.dev";

export function remitenteDe(actor: Actor): string {
  const correo = actor.usuario.correo.toLowerCase();
  if (correo.endsWith(DOMINIO_PROPIO)) return `${actor.usuario.nombre.replace(/["<>]/g, "")} · Calidev <${correo}>`;
  return process.env.CRM_REMITENTE || "Calidev <hola@calidev.dev>";
}

function responderA(hilo: string, actor: Actor): string | null {
  const dominio = process.env.CORREO_RESPUESTAS_DOMINIO?.trim();
  if (dominio) return `r+${hilo}@${dominio}`;
  const correo = actor.usuario.correo.toLowerCase();
  return correo.endsWith(DOMINIO_PROPIO) ? correo : null;
}

const nuevoHilo = () => randomBytes(8).toString("hex");

function cuerpoHtml(texto: string, pie: string | null): string {
  const parrafos = texto.split("\n").map((l) => (l.trim() ? `<p style="margin:0 0 6px">${escapar(l)}</p>` : "<br>")).join("");
  const p = pie ? `<p style="margin:24px 0 0;font-size:12px;color:#6B7A73">Si prefieres no recibir más correos de Calidev, <a href="${escapar(pie)}" style="color:#6B7A73">date de baja aquí</a>.</p>` : "";
  return envolver(parrafos + p);
}

export type NuevoCorreo = { personaId?: unknown; oportunidadId?: unknown; asunto?: unknown; cuerpo?: unknown; plantillaId?: unknown; hilo?: unknown; categoria?: unknown };

export async function enviarCorreoA(actor: Actor, d: NuevoCorreo): Promise<Mensaje> {
  exigir(actor, "mensajes:enviar");
  return despacharCorreo(actor, d);
}

/**
 * El envío sin la comprobación de `mensajes:enviar`. Solo para `envio-flujo.ts`:
 * un agente escribe solo cuando Victor aprobó el flujo, y eso lo comprueba
 * quien llama (flujo activo, versión aprobada, tope semanal, consentimiento).
 * `flujo` queda en el mensaje; `vendedor` null firma «el equipo de Calidev».
 */
export async function despacharCorreo(actor: Actor, d: NuevoCorreo, o: { flujo?: string; vendedor?: string | null } = {}): Promise<Mensaje> {
  const personaId = Number(d.personaId);
  if (!Number.isInteger(personaId)) throw new ErrorCrm(400, "campo_requerido", "Falta persona_id.", "persona_id");
  const p = await personaPorId(personaId);
  if (!p) throw new ErrorCrm(404, "no_existe", `No hay persona ${personaId}.`);
  const para = p.correo?.trim() ?? "";
  if (!esCorreo(para)) throw new ErrorCrm(400, "sin_correo", `${p.nombre} no tiene un correo válido: agrégalo en su ficha.`, "persona_id");
  const categoria = (d.categoria ?? "comercial") as Categoria;
  if (!(CATEGORIAS as readonly string[]).includes(categoria)) throw new ErrorCrm(400, "campo_invalido", "categoria: comercial o servicio.", "categoria");
  const bajas = await bajasDe(personaId);
  if (categoria === "comercial" && bajas.baja_comercial_at) throw new ErrorCrm(409, "con_baja", `${p.nombre} pidió no recibir más correos comerciales. No se envía.`);
  if (categoria === "servicio" && bajas.baja_servicio_at) throw new ErrorCrm(409, "con_baja", `${p.nombre} pidió no recibir avisos de servicio. No se envía.`);

  const oportunidadId = d.oportunidadId == null || d.oportunidadId === "" ? null : Number(d.oportunidadId);
  if (oportunidadId !== null) {
    const o = await sql`SELECT 1 FROM crm_oportunidades WHERE id = ${Number.isInteger(oportunidadId) ? oportunidadId : -1} AND persona_id = ${personaId}`;
    if (!o.rows[0]) throw new ErrorCrm(400, "campo_invalido", "Esa oportunidad no es de esta persona.", "oportunidad_id");
  }
  const plantillaId = d.plantillaId == null || d.plantillaId === "" ? null : Number(d.plantillaId);
  if (plantillaId !== null && !(await sql`SELECT 1 FROM crm_plantillas WHERE id = ${Number.isInteger(plantillaId) ? plantillaId : -1}`).rows[0]) {
    throw new ErrorCrm(400, "campo_invalido", "La plantilla no existe.", "plantilla_id");
  }
  let hilo = typeof d.hilo === "string" && d.hilo.trim() ? d.hilo.trim() : null;
  if (hilo && !(await sql`SELECT 1 FROM crm_mensajes WHERE hilo = ${hilo} AND persona_id = ${personaId} LIMIT 1`).rows[0]) {
    throw new ErrorCrm(400, "campo_invalido", "Ese hilo no es de esta persona.", "hilo");
  }
  hilo ??= nuevoHilo();

  const datos = { nombre: p.nombre, empresa: p.empresa, vendedor: "vendedor" in o ? o.vendedor : actor.usuario.nombre };
  const asunto = rellenar(typeof d.asunto === "string" ? d.asunto.trim().slice(0, 200) : "", datos);
  const cuerpo = rellenar(typeof d.cuerpo === "string" ? d.cuerpo.trim().slice(0, 10000) : "", datos);
  if (!asunto) throw new ErrorCrm(400, "campo_requerido", "Falta el asunto.", "asunto");
  if (!cuerpo) throw new ErrorCrm(400, "campo_requerido", "Falta el texto del correo.", "cuerpo");

  const de = remitenteDe(actor);
  const ins = await sql<{ id: number }>`
    INSERT INTO crm_mensajes (canal, sentido, categoria, persona_id, oportunidad_id, autor_id, hilo, de, para, asunto, cuerpo, plantilla_id, estado, flujo)
    VALUES ('correo', 'saliente', ${categoria}, ${personaId}, ${oportunidadId}, ${actor.usuario.id}, ${hilo}, ${de}, ${para}, ${asunto}, ${cuerpo}, ${plantillaId}, 'enviando', ${o.flujo ?? null})
    RETURNING id`;
  const id = ins.rows[0].id;

  const baja = categoria === "comercial" ? enlaceBaja(personaId) : null;
  const texto = baja ? `${cuerpo}\n\n—\nSi prefieres no recibir más correos de Calidev: ${baja}` : cuerpo;
  try {
    const r = await resend().enviar({
      de, para, responderA: responderA(hilo, actor), asunto, texto, html: cuerpoHtml(cuerpo, baja),
      ...(baja ? { cabeceras: { "List-Unsubscribe": `<${SITIO()}/api/crm/baja?t=${tokenBaja(personaId)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
    });
    await sql`UPDATE crm_mensajes SET estado = 'enviado', proveedor_id = ${r.id} WHERE id = ${id}`;
  } catch (e) {
    const error = (e as Error).message.slice(0, 500);
    await sql`UPDATE crm_mensajes SET estado = 'fallo', error = ${error} WHERE id = ${id}`;
    await auditar(actor, "correo_fallo", "mensaje", id, null, { persona_id: personaId, error });
    throw new ErrorCrm(502, "correo_fallo", "El correo no salió (Resend lo rechazó o no respondió). Quedó en el historial como fallido; vuelve a intentarlo.");
  }
  const m = (await mensajePorId(id))!;
  await auditar(actor, "enviar_correo", "mensaje", id, null, { persona_id: personaId, oportunidad_id: oportunidadId, asunto, hilo, flujo: o.flujo ?? null });
  return m;
}

export async function mensajePorId(id: number): Promise<Mensaje | null> {
  const r = await sql<Mensaje>`SELECT m.*, u.nombre AS autor FROM crm_mensajes m LEFT JOIN crm_usuarios u ON u.id = m.autor_id WHERE m.id = ${id}`;
  return r.rows[0] ?? null;
}

export async function listarMensajes(actor: Actor, f: { personaId?: number | null; oportunidadId?: number | null; hilo?: string | null } = {}): Promise<Mensaje[]> {
  exigir(actor, "contactos:leer");
  if (!f.personaId && !f.oportunidadId && !f.hilo) throw new ErrorCrm(400, "campo_requerido", "Filtra por persona_id, oportunidad_id o hilo.", "persona_id");
  const r = await sql<Mensaje>`
    SELECT m.*, u.nombre AS autor FROM crm_mensajes m LEFT JOIN crm_usuarios u ON u.id = m.autor_id
    WHERE m.canal = 'correo' AND (${f.personaId ?? null}::int IS NULL OR m.persona_id = ${f.personaId ?? null})
      AND (${f.oportunidadId ?? null}::int IS NULL OR m.oportunidad_id = ${f.oportunidadId ?? null}
           OR m.hilo IN (SELECT hilo FROM crm_mensajes WHERE oportunidad_id = ${f.oportunidadId ?? null}))
      AND (${f.hilo ?? null}::text IS NULL OR m.hilo = ${f.hilo ?? null})
    ORDER BY m.created_at, m.id LIMIT 500`;
  return r.rows;
}

/* ---------- Entrantes ---------- */

/** Lo citado de la respuesta («> …», «El lunes … escribió:») no se guarda: el hilo ya lo tiene. */
export const limpiarRespuesta = (texto: string): string => sinCita(texto) || texto.trim();

/** Solo lo que escribió la persona: vacío si mandó únicamente la cita. */
export function sinCita(texto: string): string {
  const lineas = texto.replace(/\r\n/g, "\n").split("\n");
  const fuera: string[] = [];
  for (const [i, l] of lineas.entries()) {
    if (/^\s*>/.test(l)) break;
    // Gmail parte «El lun, 4 ene…, Fulano <…> escribió:» en dos líneas cuando es larga.
    if (/^\s*(El|On)\b/i.test(l) && /(escribió|wrote):\s*$/i.test(l) || /^\s*(El|On)\b.{0,200}\d.{0,200}(escribió|wrote):\s*$/i.test(`${l} ${lineas[i + 1] ?? ""}`)) break;
    if (/^-{2,}\s*(Original Message|Mensaje original)/i.test(l) || /^_{10,}\s*$/.test(l)) break;
    if (/^\s*(De|From):\s/i.test(l) && /^\s*(Enviado|Sent|Fecha|Date|Para|To)\b.*:/i.test(lineas[i + 1] ?? "")) break; // Outlook
    fuera.push(l);
  }
  return fuera.join("\n").trim();
}

const sinHtml = (h: string) => h.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** «BAJA», «unsubscribe», «no me escriban más» como primera línea: baja comercial inmediata. */
export const pideBaja = (texto: string) => /^\s*(baja|darme de baja|unsubscribe|stop|no me escriban m[aá]s)\b/i.test(texto);

export function direccion(v: string): { correo: string; nombre: string | null } {
  const m = v.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { correo: m[2].trim().toLowerCase(), nombre: m[1].trim() || null } : { correo: v.trim().toLowerCase(), nombre: null };
}

export type ResultadoEntrante = { estado: "guardado" | "repetido" | "ignorado"; mensaje_id?: number; persona_id?: number; baja?: boolean };

/**
 * El webhook `email.received` de Resend (ya verificado). Busca el hilo en el
 * destinatario `r+<hilo>@…`; si no hay, la persona por el correo del
 * remitente; si es un desconocido, crea la persona y un lead «nuevo».
 */
export async function recibirCorreo(evento: { type?: string; data?: { email_id?: string; to?: string[]; received_for?: string[]; from?: string } }): Promise<ResultadoEntrante> {
  if (evento.type !== "email.received" || !evento.data?.email_id) return { estado: "ignorado" };
  const emailId = evento.data.email_id;
  const ya = await sql<{ id: number }>`SELECT id FROM crm_mensajes WHERE canal = 'correo' AND proveedor_id = ${emailId}`;
  if (ya.rows[0]) return { estado: "repetido", mensaje_id: ya.rows[0].id };

  const c = await resend().leerRecibido(emailId);
  const destinos = [...(evento.data.to ?? []), ...(evento.data.received_for ?? []), ...c.para].map((x) => direccion(x).correo);
  const hilo = destinos.map((x) => x.match(/^r\+([a-f0-9]{8,40})@/)?.[1]).find(Boolean) ?? null;
  const remitente = direccion(c.de || evento.data.from || "");

  let personaId: number | null = null;
  let oportunidadId: number | null = null;
  let hiloFinal = hilo;
  if (hilo) {
    const h = (await sql<{ persona_id: number; oportunidad_id: number | null }>`
      SELECT persona_id, oportunidad_id FROM crm_mensajes WHERE hilo = ${hilo} ORDER BY id DESC LIMIT 1`).rows[0];
    if (h) ({ persona_id: personaId, oportunidad_id: oportunidadId } = h);
    else hiloFinal = null;
  }
  if (!personaId && esCorreo(remitente.correo)) {
    personaId = (await sql<{ id: number }>`SELECT id FROM crm_personas WHERE lower(correo) = ${remitente.correo} AND fusionada_en IS NULL ORDER BY id LIMIT 1`).rows[0]?.id ?? null;
  }
  if (!personaId) {
    if (!esCorreo(remitente.correo)) return { estado: "ignorado" };
    const p = await crearPersona(null, { nombre: remitente.nombre || remitente.correo.split("@")[0], correo: remitente.correo, origen: "correo" });
    personaId = p.id;
    const manana = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    const o = await crearOportunidad(null, { titulo: `Nuevo contacto por correo · ${p.nombre}`, personaId, etapa: "nuevo", proximoPaso: "Responder el correo", proximoPasoAt: manana, origen: "correo" });
    oportunidadId = o.id;
  }

  const cuerpo = limpiarRespuesta(c.texto ?? (c.html ? sinHtml(c.html) : "")).slice(0, 20000) || "(sin texto)";
  const ins = await sql<{ id: number }>`
    INSERT INTO crm_mensajes (canal, sentido, persona_id, oportunidad_id, hilo, de, para, asunto, cuerpo, estado, proveedor_id)
    VALUES ('correo', 'entrante', ${personaId}, ${oportunidadId}, ${hiloFinal ?? nuevoHilo()}, ${remitente.correo}, ${destinos[0] ?? null},
      ${c.asunto?.slice(0, 300) ?? null}, ${cuerpo}, 'recibido', ${emailId})
    ON CONFLICT (canal, proveedor_id) WHERE proveedor_id IS NOT NULL DO NOTHING
    RETURNING id`;
  if (!ins.rows[0]) return { estado: "repetido" };
  const baja = pideBaja(cuerpo);
  if (baja) await marcarBaja(null, personaId, "comercial", "respondió pidiendo la baja");
  await auditar(null, "recibir_correo", "mensaje", ins.rows[0].id, null, { persona_id: personaId, hilo: hiloFinal, baja });
  return { estado: "guardado", mensaje_id: ins.rows[0].id, persona_id: personaId, baja };
}
