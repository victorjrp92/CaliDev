import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "../actor";
import { usarModelo } from "../agentes/modelo";
import { LLENO, prospectar } from "../agentes/prospeccion";
import { asegurarEsquema } from "../esquema";
import { crearPersona } from "../personas";
import { crearUsuario } from "../usuarios";
import { calificar, elegirCorreo, UMBRAL } from "./calificar";
import { problemaDeApertura } from "./correo";
import { type Negocio, usarMapas } from "./mapas";
import { PRODUCTOS } from "./productos";
import { crearBusqueda, descartarProspecto, listarProspectos, marcarEnviado, prospectoRespondio } from "./prospectos";
import { correosDe, ipPrivada, leerWeb, usarLector } from "./web";

/**
 * Prospección: buscar, calificar, dejar el correo escrito y marcar qué pasó.
 * Google Maps, las webs y el modelo son falsos; la base es de verdad.
 *   DB_MAX_CONEXIONES=1 SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/prospeccion/prospeccion.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
let n = 0;
const telefono = () => `+5760${s.slice(-5)}${String(++n).padStart(3, "0")}`;
const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};
const WEB = "Empresa de aseo por horas y por días para hogares y oficinas desde 2017. Nuestras operarias son personal capacitado. Operarias en oficinas, colegios, clínicas y oficinas. Trabaja con nosotros.";
const APERTURA = "Vi que atienden hogares y oficinas desde 2017 y que mandan operarias por horas o por días. Con la gente repartida, cuadrar quién va a dónde suele quedar en manos de una sola persona.";
const ficha = { nombre: "Aseo Norte", ciudad: "Cali", categoria: "Servicio de limpieza", resenas: 40, calificacion: 4.6, texto: WEB };
const negocio = (n: string): Negocio => ({ nombre: `${n} ${s}`, categoria: "Servicio de limpieza de viviendas", url: `https://${n}-${s}.co`, dominio: `${n}-${s}.co`, telefono: telefono(), calificacion: 4.6, resenas: 40 });

async function persona(rol: "dueno" | "vendedor"): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: "Marta Ventas", correo: `pr${++n}+${s}@prueba.dev`, tipo: "humano", rol });
  return { usuario, origen: "ui", alcances: null, claveId: null };
}

test("la entrada del correo no puede traer cifras inventadas, enlaces ni frases de plantilla", () => {
  assert.equal(problemaDeApertura(APERTURA, ficha), null);
  assert.match(problemaDeApertura(APERTURA.replace("2017", "2009"), ficha) ?? "", /2009/);
  assert.ok(problemaDeApertura(`${APERTURA} Más en www.calidev.dev`, ficha));
  assert.ok(problemaDeApertura(APERTURA.replace("Vi que", "Espero que se encuentren bien. Vi que"), ficha));
  assert.ok(problemaDeApertura("Vi su web.", ficha));
});

test("califica por lo que dice la web y solo escribe a correos de contacto", () => {
  const p = PRODUCTOS.servinomic;
  assert.ok(calificar(p, { nombre: "Aseo Norte", texto: WEB, categoria: ficha.categoria, resenas: 40, calificacion: 4.6 }).puntos >= UMBRAL);
  assert.ok(calificar(p, { nombre: "Tienda", texto: "Venta de detergentes al por mayor.", categoria: "Proveedor de productos de limpieza", resenas: 40, calificacion: 4.6 }).puntos < UMBRAL);
  assert.equal(elegirCorreo(["laura.gomez@aseonorte.co", "info@aseonorte.co"], "aseonorte.co", "Aseo Norte"), "info@aseonorte.co");
  assert.equal(elegirCorreo(["ventas.cali@aseonorte.co"], "aseonorte.co", "Aseo Norte"), "ventas.cali@aseonorte.co");
  assert.equal(elegirCorreo(["admin.laura@aseonorte.co"], "aseonorte.co", "Aseo Norte"), null, "un correo con nombre propio es un dato personal");
  assert.equal(elegirCorreo(["habeasdata@aseonorte.co", "info@agenciaweb.co"], "aseonorte.co", "Aseo Norte"), null);
});

test("leer webs ajenas no llega a la red interna", async () => {
  for (const ip of ["127.0.0.1", "10.0.0.8", "192.168.1.1", "169.254.169.254", "172.16.0.1", "::1", "fd00::1", "::ffff:127.0.0.1"]) assert.equal(ipPrivada(ip), true, ip);
  assert.equal(ipPrivada("8.8.8.8"), false);
  for (const url of ["http://127.0.0.1:54329/", "http://localhost/", "file:///etc/passwd", "http://169.254.169.254/latest/meta-data/"]) assert.equal(await leerWeb(url), null, url);
  assert.deepEqual(correosDe('<a href="mailto:Info@Aseo.co?subject=x">x</a> <img src="logo@2x.png">'), ["info@aseo.co"]);
});

test("de la búsqueda a la oportunidad: escribe, espera, insiste una vez y pasa a Ventas", async () => {
  await asegurarEsquema();
  const a = await persona("dueno");
  const vendedor = await persona("vendedor");
  await crearPersona(a, { nombre: "Ya cliente", correo: `gerencia@conocida-${s}.co`, empresa: `Conocida ${s}`, origen: "prueba" });
  await sql`UPDATE crm_busquedas SET activa = FALSE`;
  await sql`UPDATE crm_prospectos SET estado = 'descartado' WHERE estado IN ('nuevo', 'listo')`;
  await crearBusqueda(a, { producto: "servinomic", que: `aseo ${s}`, ciudad: "Cali" });
  await assert.rejects(crearBusqueda(a, { producto: "servinomic", que: `ASEO  ${s}`, ciudad: "Cali" }), codigo(409, "ya_existe"));
  await assert.rejects(crearBusqueda(a, { producto: "otro", que: "abogados", ciudad: "Cali" }), codigo(400, "campo_invalido"));

  let busquedas = 0;
  usarMapas(async () => {
    busquedas++;
    return { negocios: [...["buena", "conocida", "tienda", "muda", "caida"].map(negocio), { ...negocio("sinweb"), url: null, dominio: null }], costo: 0.002 };
  });
  usarLector(async (url) => {
    const quien = new URL(url).hostname.split("-")[0];
    if (quien === "caida") return null;
    if (quien === "tienda") return { texto: "Venta de detergentes.", correos: [`info@tienda-${s}.co`] };
    return { texto: WEB, correos: quien === "muda" ? [] : [`info@${quien}-${s}.co`] };
  });
  usarModelo(async () => ({ encaja: true, resumen: "Manda operarias por horas.", asunto: "Horarios del equipo.", apertura: APERTURA }));

  const c = await prospectar();
  assert.deepEqual([c.nuevas, c.leidas, c.listas, c.cartas, c.descartadas, c.costo_usd], [5, 3, 3, 1, 2, 0.002], "la conocida no entra; de cinco, tres para llamar y una de ellas con correo escrito");
  await prospectar();
  assert.equal(busquedas, 1, "la misma búsqueda no se paga dos veces en un mes");

  const p = (await listarProspectos(a, "listo", { limite: 200 })).find((x) => x.dominio === `buena-${s}.co`);
  assert.ok(p);
  assert.equal(p.asunto, "horarios del equipo");
  assert.ok(p.cuerpo?.includes(APERTURA) && p.cuerpo.includes("no vuelvo a escribirles"));

  assert.equal((await listarProspectos(vendedor, "listo")).length, 0, "el vendedor solo ve las suyas");
  await assert.rejects(marcarEnviado(vendedor, p.id), codigo(404, "no_existe"));
  await assert.rejects(prospectoRespondio(a, p.id), codigo(409, "ya_cambio"), "sin escribirle no pudo responder");
  assert.equal((await marcarEnviado(a, p.id)).estado, "contactado");
  await assert.rejects(marcarEnviado(a, p.id), codigo(409, "no_insistir"), "el segundo no sale el mismo día");
  await sql`UPDATE crm_prospectos SET contactado_at = NOW() - INTERVAL '6 days' WHERE id = ${p.id}`;
  assert.ok((await marcarEnviado(a, p.id)).insistido_at);
  await assert.rejects(marcarEnviado(a, p.id), codigo(409, "no_insistir"), "no hay tercero");

  const r = await prospectoRespondio(a, p.id);
  const o = (await sql<{ etapa: string; origen: string; responsable_id: number; persona_id: number }>`SELECT * FROM crm_oportunidades WHERE id = ${r.oportunidad_id}`).rows[0];
  assert.deepEqual([o.etapa, o.origen, o.responsable_id], ["con_correo", "prospeccion", a.usuario.id]);
  await assert.rejects(descartarProspecto(a, p.id, null), codigo(409, "ya_cambio"));
});

test("si el modelo falla, la empresa queda para llamar; si hay muchos correos sin enviar, no escribe más", async () => {
  const a = await persona("dueno");
  await crearBusqueda(a, { producto: "servinomic", que: `otra ${s}`, ciudad: "Medellín" });
  usarMapas(async () => ({ negocios: [negocio("espera")], costo: 0.002 }));
  usarModelo(async () => {
    throw new Error("Gemini caído");
  });
  const espera = `espera-${s}.co`;
  const carta = async () => (await sql<{ estado: string; asunto: string | null }>`SELECT estado, asunto FROM crm_prospectos WHERE dominio = ${espera}`).rows[0];
  const c = await prospectar();
  assert.deepEqual([c.listas, c.cartas], [1, 0]);
  assert.equal((await prospectar()).cartas, 0, "no insiste al modelo en la hora siguiente");
  await sql`UPDATE crm_prospectos SET updated_at = NOW() - INTERVAL '7 hours' WHERE dominio = ${espera}`;
  await assert.rejects(prospectar(), /Gemini/);
  assert.deepEqual(await carta(), { estado: "listo", asunto: null });
  await sql`UPDATE crm_prospectos SET updated_at = NOW() - INTERVAL '7 hours' WHERE dominio = ${espera}`;
  usarModelo(async () => ({ encaja: true, resumen: "Manda operarias por horas.", asunto: "horarios del equipo", apertura: APERTURA }));

  await sql`INSERT INTO crm_prospectos (busqueda_id, producto, dominio, url, nombre, ciudad, estado, asunto)
            SELECT (SELECT MAX(id) FROM crm_busquedas), 'servinomic', 'lleno' || g || '-' || ${s} || '.co', 'https://x.co', 'Lleno', 'Cali', 'listo', 'x' FROM generate_series(1, ${LLENO}::int) g`;
  assert.ok((await prospectar()).pausa);
  assert.equal((await carta()).asunto, null);
  await sql`UPDATE crm_prospectos SET estado = 'descartado' WHERE nombre = 'Lleno'`;
  assert.equal((await prospectar()).cartas, 1);
  assert.ok((await carta()).asunto);
});
