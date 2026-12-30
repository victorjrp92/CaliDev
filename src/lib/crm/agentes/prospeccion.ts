import { sql } from "@/lib/db";
import type { Actor } from "../actor";
import { auditar } from "../auditoria";
import { lecciones } from "../prospeccion/aprendizaje";
import { calificar, elegirCorreo, UMBRAL } from "../prospeccion/calificar";
import { redactar } from "../prospeccion/correo";
import { buscarEnMapas } from "../prospeccion/mapas";
import { descartarBloqueadas } from "../prospeccion/no-contactar";
import { productoDe } from "../prospeccion/productos";
import type { Prospecto } from "../prospeccion/prospectos";
import { leerWeb } from "../prospeccion/web";
import { actorDeAgente } from "./identidad";

/**
 * El agente de prospección, varias veces cada madrugada o con «Buscar ahora».
 * Primero califica: busca empresas en Google Maps, lee su web y descarta las que
 * no son cliente. Después escribe el correo de las que publican uno. No llama ni
 * envía nada: lo que deja listo lo toman el reparto (reparto.ts) y el envío.
 *
 * Con FONDO empresas esperando vendedor no busca más, y con LLENO correos sin
 * enviar no escribe más. Todo cabe en los 60 s de una función.
 */
export const LLENO = 20;
export const FONDO = 60;
const WEBS = 24;
const CARTAS = 8;
const BUSQUEDAS = 3;
const DIAS_REPETIR = 30;

export type Corrida = { buscadas: string | null; nuevas: number; leidas: number; listas: number; cartas: number; descartadas: number; costo_usd: number; pausa: string | null };

/** Trae empresas de la búsqueda activa que lleva más tiempo sin correr. Devuelve false si no queda ninguna pendiente. */
async function buscar(agente: Actor, c: Corrida): Promise<boolean> {
  // Se marca antes de buscar: dos corridas a la vez no pagan la misma búsqueda.
  const b = (await sql<{ id: number; producto: string; que: string; ciudad: string; ubicacion: number }>`
    UPDATE crm_busquedas SET ultima_at = NOW() WHERE id = (
      SELECT id FROM crm_busquedas WHERE activa AND (ultima_at IS NULL OR ultima_at < NOW() - make_interval(days => ${DIAS_REPETIR}))
      ORDER BY ultima_at NULLS FIRST, id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id, producto, que, ciudad, ubicacion`).rows[0];
  if (!b) return false;
  let hallazgo;
  try {
    hallazgo = await buscarEnMapas(b.que, b.ubicacion);
  } catch (e) {
    await sql`UPDATE crm_busquedas SET ultima_at = NULL WHERE id = ${b.id}`;
    throw e;
  }
  c.buscadas = [c.buscadas, `${b.que} en ${b.ciudad}`].filter(Boolean).join(", ");
  c.costo_usd += hallazgo.costo;
  await sql`UPDATE crm_busquedas SET costo_usd = costo_usd + ${hallazgo.costo} WHERE id = ${b.id}`;
  let nuevas = 0;
  for (const n of hallazgo.negocios) {
    // Quien ya está en el CRM (cliente, contacto o conversación abierta) no es un prospecto.
    const r = await sql`
      INSERT INTO crm_prospectos (busqueda_id, producto, dominio, url, nombre, ciudad, categoria, telefono, calificacion, resenas)
      SELECT ${b.id}, ${b.producto}, ${n.dominio}, ${n.url}, ${n.nombre}, ${b.ciudad}, ${n.categoria}, ${n.telefono}, ${n.calificacion}, ${n.resenas}
      WHERE NOT EXISTS (SELECT 1 FROM crm_empresas WHERE lower(nombre) = lower(${n.nombre}))
        AND NOT EXISTS (SELECT 1 FROM crm_personas WHERE lower(correo) LIKE ${n.dominio && `%@${n.dominio}`} OR whatsapp = ${n.telefono && n.telefono.slice(1)})
      ON CONFLICT DO NOTHING`;
    nuevas += r.rowCount;
  }
  c.nuevas += nuevas;
  await auditar(agente, "buscar", "busqueda", b.id, null, { nuevas, costo_usd: hallazgo.costo });
  return true;
}

/** Lee la web de las nuevas, si la tienen, y decide cuáles valen una llamada o un correo. */
async function calificarNuevas(c: Corrida): Promise<void> {
  // `intentos` sube al tomarlas: si la función muere a la mitad, el lote siguiente no se queda pegado en las mismas.
  const lote = (await sql<Prospecto>`
    UPDATE crm_prospectos SET intentos = intentos + 1, updated_at = NOW() WHERE id IN (
      SELECT id FROM crm_prospectos WHERE estado = 'nuevo' AND intentos < 3 ORDER BY intentos, resenas DESC, id LIMIT ${WEBS} FOR UPDATE SKIP LOCKED) RETURNING *`).rows;
  const ajustes = new Map((await lecciones()).map((l) => [`${l.producto}|${l.categoria}`, l.ajuste]));
  await Promise.all(lote.map(async (p) => {
    const producto = productoDe(p.producto);
    const web = producto && p.url ? await leerWeb(p.url) : null;
    if (web) c.leidas++;
    const { puntos, razones } = producto
      ? calificar(producto, {
          nombre: p.nombre, texto: p.url ? (web?.texto ?? "") : null, categoria: p.categoria, resenas: p.resenas,
          calificacion: p.calificacion === null ? null : Number(p.calificacion), ajuste: ajustes.get(`${p.producto}|${p.categoria}`),
        })
      : { puntos: 0, razones: [] };
    const correo = web && p.dominio && !producto?.soloLlamada ? elegirCorreo(web.correos, p.dominio, p.nombre) : null;
    const motivo = p.url && !web ? "Su web no abre."
      : puntos < UMBRAL ? "No se parece a nuestros clientes."
      : !correo && !p.telefono ? "No publica ni correo ni teléfono."
      : null;
    await sql`
      UPDATE crm_prospectos SET estado = ${motivo ? "descartado" : "listo"}, motivo = ${motivo}, puntos = ${puntos}, razones = ${JSON.stringify(razones)},
        correo = ${correo}, intentos = 0, updated_at = NOW() WHERE id = ${p.id} AND estado = 'nuevo'`;
    if (motivo) c.descartadas++;
    else c.listas++;
  }));
}

/**
 * Deja escrito el correo de las que publican uno y no están en manos de un vendedor;
 * primero las que no tienen teléfono. Tras un fallo del modelo espera seis horas:
 * si no, una caída de tres horas gastaría los tres intentos.
 */
async function escribirCartas(c: Corrida): Promise<void> {
  const lote = (await sql<Prospecto>`
    UPDATE crm_prospectos SET intentos = intentos + 1, updated_at = NOW() WHERE id IN (
      SELECT id FROM crm_prospectos WHERE estado = 'listo' AND correo IS NOT NULL AND asunto IS NULL AND asignado_a IS NULL AND intentos < 3
        AND (intentos = 0 OR updated_at < NOW() - INTERVAL '6 hours')
      ORDER BY telefono IS NOT NULL, puntos DESC, id LIMIT ${CARTAS} FOR UPDATE SKIP LOCKED) RETURNING *`).rows;
  let fallo: unknown = null;
  await Promise.all(lote.map(async (p) => {
    try {
      const producto = productoDe(p.producto);
      const web = producto && p.url ? await leerWeb(p.url) : null;
      if (!producto || !web) return;
      const carta = await redactar(producto, {
        nombre: p.nombre, ciudad: p.ciudad, categoria: p.categoria, resenas: p.resenas, calificacion: p.calificacion === null ? null : Number(p.calificacion), texto: web.texto,
      });
      // El reparto pudo dársela a un vendedor mientras se escribía: entonces la carta sobra.
      const r = carta.encaja
        ? await sql`
            UPDATE crm_prospectos SET resumen = ${carta.resumen}, asunto = ${carta.asunto}, cuerpo = ${carta.cuerpo}, updated_at = NOW()
            WHERE id = ${p.id} AND estado = 'listo' AND asignado_a IS NULL`
        : await sql`UPDATE crm_prospectos SET estado = 'descartado', motivo = ${carta.motivo}, updated_at = NOW() WHERE id = ${p.id} AND estado = 'listo' AND asignado_a IS NULL`;
      if (carta.encaja) c.cartas += r.rowCount;
      else c.descartadas += r.rowCount;
    } catch (e) {
      // Falla del modelo, no de la empresa: se reintenta más tarde (hasta tres veces).
      fallo = e;
    }
  }));
  if (fallo && !c.listas && !c.cartas) throw fallo;
  if (fallo) console.error("CRM prospección, cartas:", fallo);
}

export async function prospectar(): Promise<Corrida> {
  const agente = await actorDeAgente("prospeccion");
  const c: Corrida = { buscadas: null, nuevas: 0, leidas: 0, listas: 0, cartas: 0, descartadas: 0, costo_usd: 0, pausa: null };
  const contar = async () => (await sql<{ nuevas: number; fondo: number; cartas: number }>`
    SELECT COUNT(*) FILTER (WHERE estado = 'nuevo' AND intentos < 3)::int AS nuevas,
      COUNT(*) FILTER (WHERE estado = 'listo' AND repartido_a IS NULL AND telefono IS NOT NULL)::int AS fondo,
      COUNT(*) FILTER (WHERE estado = 'listo' AND asignado_a IS NULL AND asunto IS NOT NULL)::int AS cartas FROM crm_prospectos`).rows[0];

  const antes = await contar();
  if (antes.fondo >= FONDO) c.pausa = `Hay ${antes.fondo} empresas esperando que se repartan.`;
  else {
    for (let i = 0; i < BUSQUEDAS && (await contar()).nuevas < WEBS; i++) if (!(await buscar(agente, c))) break;
    await calificarNuevas(c);
    await descartarBloqueadas();
  }
  if (antes.cartas >= LLENO) c.pausa ??= `Hay ${antes.cartas} correos escritos sin enviar.`;
  else await escribirCartas(c);
  await auditar(agente, "prospectar", "prospecto", null, null, c);
  return c;
}
