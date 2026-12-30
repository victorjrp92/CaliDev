import assert from "node:assert/strict";
import { before, test } from "node:test";
import { sql } from "@/lib/db";
import type { Correo } from "@/lib/delegar/correos/enviar";
import type { Actor } from "../actor";
import { usarModelo } from "../agentes/modelo";
import { prospectar } from "../agentes/prospeccion";
import { asegurarEsquema } from "../esquema";
import { crearUsuario } from "../usuarios";
import { ajusteDe, lecciones } from "./aprendizaje";
import { calificar, UMBRAL } from "./calificar";
import { responderLlamada } from "./llamadas";
import { telefonoDe, usarMapas } from "./mapas";
import { PRODUCTOS } from "./productos";
import { crearBusqueda, listarProspectos } from "./prospectos";
import { POR_DIA, repartirLeads, usarEnviador } from "./reparto";
import { usarLector } from "./web";

/**
 * Leads para llamar: reparto, plazo de 24 horas hábiles, las tres respuestas y lo
 * que enseñan. Los correos, Google Maps y las webs son falsos; la base es de verdad.
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
let n = 0;
let enviados: Correo[] = [];
const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};

async function persona(rol: "dueno" | "vendedor", acepto = true): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: `Persona ${++n}`, correo: `le${n}+${s}@prueba.dev`, tipo: "humano", rol });
  if (acepto) await sql`UPDATE crm_usuarios SET hash_clave = 'x' WHERE id = ${usuario.id}`;
  return { usuario, origen: "ui", alcances: null, claveId: null };
}

async function empresa(d: { correo?: string; asignado?: number; categoria?: string; telefono?: string | null } = {}): Promise<number> {
  const i = ++n;
  const tel = d.telefono === undefined ? `+573${s.slice(-6)}${String(i).padStart(3, "0")}` : d.telefono;
  const r = await sql<{ id: number }>`
    INSERT INTO crm_prospectos (busqueda_id, producto, dominio, url, nombre, ciudad, categoria, telefono, correo, puntos, razones, estado, asignado_a, plazo_desde)
    VALUES ((SELECT MIN(id) FROM crm_busquedas), 'servinomic', ${`l${i}-${s}.co`}, 'https://x.co', ${`Lead ${i} ${s}`}, 'Cali', ${d.categoria ?? "Limpieza"}, ${tel},
      ${d.correo ?? null}, 60, '["es del sector"]', 'listo', ${d.asignado ?? null}, ${d.asignado ? new Date() : null}) RETURNING id`;
  return r.rows[0].id;
}

type Fila = { estado: string; asignado_a: number | null; no_contesta: number; reasignado: number; motivo: string | null; oportunidad_id: number | null };
const fila = async (id: number) => (await sql<Fila>`SELECT estado, asignado_a, no_contesta, reasignado, motivo, oportunidad_id FROM crm_prospectos WHERE id = ${id}`).rows[0];
const deQuien = async (a: Actor) => (await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM crm_prospectos WHERE estado = 'listo' AND asignado_a = ${a.usuario.id}`).rows[0].n;

/** Deja fuera de juego lo que crearon otras pruebas de la misma base. */
async function limpiar() {
  enviados = [];
  await sql`UPDATE crm_usuarios SET activo = FALSE WHERE rol IN ('vendedor', 'dueno')`;
  await sql`UPDATE crm_prospectos SET estado = 'descartado' WHERE estado IN ('nuevo', 'listo')`;
}

before(async () => {
  await asegurarEsquema();
  usarEnviador(async (c) => {
    enviados.push(c);
    return true;
  });
});

test("reparte cinco al día por vendedor, y a las 24 horas hábiles pasa a otro y luego al dueño", async () => {
  await limpiar();
  const [v1, v2, dueno] = [await persona("vendedor"), await persona("vendedor"), await persona("dueno")];
  const invitado = await persona("vendedor", false);
  for (let i = 0; i < 10; i++) await empresa({ correo: `info@l${i}.co` });
  const sinTelefono = await empresa({ telefono: null });
  const soloLlamada = [await empresa(), await empresa()];

  assert.equal((await repartirLeads(new Date("2027-03-06T15:00:00Z"))).nuevas, 0, "un sábado no reparte");
  assert.equal((await repartirLeads(new Date("2027-03-22T15:00:00Z"))).nuevas, 0, "un festivo no reparte");

  const lunes = new Date("2027-03-01T15:00:00Z");
  const dos = await Promise.all([repartirLeads(lunes), repartirLeads(lunes)]);
  assert.equal(dos[0].nuevas + dos[1].nuevas, 2 * POR_DIA, "dos corridas a la vez no pasan del tope");
  assert.deepEqual([await deQuien(v1), await deQuien(v2), await deQuien(dueno), await deQuien(invitado)], [POR_DIA, POR_DIA, 0, 0]);
  for (const id of soloLlamada) assert.ok((await fila(id)).asignado_a, "primero las que solo se pueden llamar");
  assert.equal((await fila(sinTelefono)).asignado_a, null);
  assert.equal((await repartirLeads(new Date("2027-03-01T20:00:00Z"))).nuevas, 0, "el tope es por día");
  const aviso = enviados.find((c) => c.para === v1.usuario.correo);
  assert.ok(aviso?.texto.includes("+573") && aviso.texto.includes("/crm/prospectos?vista=llamar"));

  const deV1 = (await listarProspectos(v1, "llamar")).map((p) => p.id);
  assert.equal(deV1.length, POR_DIA);
  assert.equal((await repartirLeads(new Date("2027-03-02T14:59:00Z"))).reasignadas, 0, "23 h 59 min: todavía es suya");
  assert.equal((await repartirLeads(new Date("2027-03-02T15:00:00Z"))).reasignadas, 2 * POR_DIA);
  for (const id of deV1) assert.deepEqual(((f) => [f.asignado_a, f.reasignado])(await fila(id)), [v2.usuario.id, 1]);
  await repartirLeads(new Date("2027-03-03T15:00:00Z"));
  for (const id of deV1) assert.deepEqual(((f) => [f.asignado_a, f.reasignado])(await fila(id)), [dueno.usuario.id, 2]);
  assert.equal((await repartirLeads(new Date("2027-04-14T15:00:00Z"))).reasignadas > 0, true, "las dos del segundo día también vencen");
  for (const id of deV1) assert.equal((await fila(id)).asignado_a, dueno.usuario.id, "al dueño no le vence");
});

test("si un vendedor se va, sus empresas pasan enseguida a otro; sin vendedores, al dueño", async () => {
  await limpiar();
  const [v1, v2, dueno] = [await persona("vendedor"), await persona("vendedor"), await persona("dueno")];
  const id = await empresa({ asignado: v1.usuario.id });
  const hoy = new Date("2027-03-01T15:00:00Z");
  await sql`UPDATE crm_prospectos SET plazo_desde = ${hoy} WHERE id = ${id}`;
  await sql`UPDATE crm_usuarios SET activo = FALSE WHERE id = ${v1.usuario.id}`;
  await repartirLeads(hoy);
  assert.equal((await fila(id)).asignado_a, v2.usuario.id);
  await sql`UPDATE crm_usuarios SET activo = FALSE WHERE id = ${v2.usuario.id}`;
  await repartirLeads(hoy);
  assert.equal((await fila(id)).asignado_a, dueno.usuario.id);
});

test("las tres respuestas del vendedor, y nadie toca lo ajeno", async () => {
  await limpiar();
  const [a, b] = [await persona("vendedor"), await persona("vendedor")];
  const mia = await empresa({ asignado: a.usuario.id });
  await sql`UPDATE crm_prospectos SET producto = 'seirihost' WHERE id = ${mia}`;
  assert.equal((await listarProspectos(b, "llamar")).length, 0);
  await assert.rejects(responderLlamada(b, mia, { resultado: "interesado" }), codigo(404, "no_existe"));

  const r = await responderLlamada(a, mia, { resultado: "interesado", nota: "Quiere verlo el martes" });
  const o = (await sql<{ etapa: string; responsable_id: number; producto: string }>`
    SELECT o.etapa, o.responsable_id, p.nombre AS producto FROM crm_oportunidades o LEFT JOIN crm_productos p ON p.id = o.producto_id WHERE o.id = ${r.oportunidad_id}`).rows[0];
  assert.deepEqual([o.etapa, o.responsable_id, o.producto], ["nuevo", a.usuario.id, "SeiriHost"], "sin producto se cotizaría con el precio de ServiNomic");
  await assert.rejects(responderLlamada(a, mia, { resultado: "no_contesta" }), codigo(409, "ya_cambio"));

  const otra = await empresa({ asignado: a.usuario.id });
  await assert.rejects(responderLlamada(a, otra, { resultado: "no_sirve" }), codigo(400, "campo_requerido"));
  await assert.rejects(responderLlamada(a, otra, { resultado: "no_sirve", motivo: "otro" }), codigo(400, "campo_requerido"));
  await responderLlamada(a, otra, { resultado: "no_sirve", motivo: "ya_tiene_software", nota: "Usan Siigo" });
  assert.deepEqual(((f) => [f.estado, f.motivo])(await fila(otra)), ["descartado", "Ya tiene un sistema: Usan Siigo"]);
});

test("a la tercera sin contestar pasa al correo, o se cierra si no publica uno", async () => {
  await limpiar();
  const a = await persona("vendedor");
  const conCorreo = await empresa({ asignado: a.usuario.id, correo: "info@tercera.co" });
  const sinCorreo = await empresa({ asignado: a.usuario.id });
  const dos = await Promise.allSettled([1, 2].map(() => responderLlamada(a, conCorreo, { resultado: "no_contesta" })));
  assert.equal(dos.filter((x) => x.status === "fulfilled").length, 1, "dos clics a la vez cuentan como una llamada");
  for (let i = 0; i < 2; i++) await responderLlamada(a, conCorreo, { resultado: "no_contesta" });
  for (let i = 0; i < 3; i++) await responderLlamada(a, sinCorreo, { resultado: "no_contesta" });
  assert.deepEqual(((f) => [f.estado, f.asignado_a, f.no_contesta])(await fila(conCorreo)), ["listo", null, 3]);
  assert.deepEqual(((f) => [f.estado, f.motivo])(await fila(sinCorreo)), ["descartado", "No contestó 3 llamadas."]);
});

test("lo que marcan los vendedores sube o baja la calificación de esa categoría", async () => {
  assert.equal(ajusteDe({ respuestas: 2, interesados: 0, fuera: 2 }), 0, "con dos respuestas no concluye");
  assert.equal(ajusteDe({ respuestas: 5, interesados: 0, fuera: 3 }), -25);
  assert.equal(ajusteDe({ respuestas: 6, interesados: 2, fuera: 1 }), 10);
  await limpiar();
  const a = await persona("vendedor");
  const categoria = `Lavado ${s}`;
  for (let i = 0; i < 3; i++) await responderLlamada(a, await empresa({ asignado: a.usuario.id, categoria }), { resultado: "no_sirve", motivo: "no_es_tipo" });
  assert.equal((await lecciones()).find((l) => l.categoria === categoria)?.ajuste, -25);
});

test("hoteles independientes de nota media, y despachos solo por teléfono", async () => {
  const hotel = (nombre: string, calificacion: number | null, resenas = 300) =>
    calificar(PRODUCTOS.seirihost, { nombre, texto: "Hotel con recepción 24 horas y habitaciones.", categoria: "Hotel", resenas, calificacion }).puntos >= UMBRAL;
  assert.deepEqual([hotel("Hotel El Prado", 3.6), hotel("Hotel El Prado", 4.2), hotel("Hotel El Prado", 3.5), hotel("Hotel El Prado", 4.3), hotel("Hotel El Prado", 4, 99), hotel("Hotel El Prado", null)], [true, true, false, false, false, false]);
  assert.equal(hotel("Ibis Budget Cali", 4), false, "una cadena no decide aquí");
  assert.equal(telefonoDe("+57 602 485 1200"), "+576024851200");
  assert.equal(telefonoDe("+1 305 555 0100"), null);

  await limpiar();
  await sql`UPDATE crm_busquedas SET activa = FALSE`;
  await crearBusqueda(await persona("dueno"), { producto: "seirilegal", que: `abogados ${s}`, ciudad: "Cali" });
  const dominio = `despacho-${s}.co`;
  usarMapas(async () => ({ negocios: [{ nombre: `Despacho ${s}`, categoria: "Abogado", url: `https://${dominio}`, dominio, telefono: `+5723${s.slice(-8)}`, calificacion: 4.5, resenas: 40 }], costo: 0 }));
  usarLector(async () => ({ texto: "Despacho de abogados. Nuestro equipo de abogados lleva procesos y demandas. Consulta jurídica con abogados.", correos: [`info@${dominio}`] }));
  usarModelo(async () => {
    throw new Error("a un despacho no se le escribe");
  });
  const c = await prospectar();
  assert.deepEqual([c.listas, c.cartas], [1, 0]);
  assert.equal((await sql<{ correo: string | null }>`SELECT correo FROM crm_prospectos WHERE dominio = ${dominio}`).rows[0].correo, null);
});
