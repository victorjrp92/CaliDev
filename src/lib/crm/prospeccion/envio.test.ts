import assert from "node:assert/strict";
import { before, test } from "node:test";
import { sql } from "@/lib/db";
import type { Correo } from "@/lib/delegar/correos/enviar";
import type { Actor } from "../actor";
import { correoFrio } from "../agentes/correo-frio";
import { usarModelo } from "../agentes/modelo";
import { asegurarEsquema } from "../esquema";
import { crearPersona } from "../personas";
import { crearUsuario } from "../usuarios";
import { abrirBuzon, type Buzon, type Recibido, usarBuzon } from "./buzon";
import { CON_APROBACION, estadoCorreo, pausarCorreo } from "./envio";
import { aprobarCorreo, descartarProspecto, marcarEnviado, soloAMano } from "./prospectos";
import { repartirLeads, usarEnviador } from "./reparto";
import { claseEvidente } from "./respuestas";

/**
 * El correo que sale solo: aprobación de los primeros 30, topes, una sola
 * insistencia, cada clase de respuesta y el freno. El buzón, el modelo y los
 * avisos son falsos; la base es de verdad.
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
let n = 0;
let avisos: Correo[] = [];
let salidos: { para: string; asunto: string; texto: string; hilo: string | null }[] = [];
let bandeja: Recibido[] = [];
let falla: string | null = null;
const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};

const buzon: Buzon = {
  direccion: "contacto@buzon-de-prueba.co",
  async enviar(m) {
    await new Promise((r) => setTimeout(r, 5));
    if (falla) throw new Error(falla);
    salidos.push(m);
    return { id: `sal-${++n}-${s}`, hilo: m.hilo ?? `hilo-${m.para}` };
  },
  async pagina(token) {
    const i = Number(token ?? 0);
    return { mensajes: bandeja.slice(i, i + 2), siguiente: i + 2 < bandeja.length ? String(i + 2) : null };
  },
};

/** Llega un mensaje: por defecto, en el hilo que abrimos con esa dirección. */
function llega(de: string, texto: string, d: { asunto?: string; hilo?: string } = {}) {
  bandeja.unshift({ id: `ent-${++n}-${s}`, hilo: d.hilo ?? `hilo-${de}`, de: `Alguien <${de}>`, asunto: d.asunto ?? "turnos", texto, fecha: new Date() });
}

async function persona(rol: "dueno" | "vendedor"): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: `Persona ${++n}`, correo: `en${n}+${s}@prueba.dev`, tipo: "humano", rol });
  await sql`UPDATE crm_usuarios SET hash_clave = 'x' WHERE id = ${usuario.id}`;
  return { usuario, origen: "ui", alcances: null, claveId: null };
}

type Empresa = { id: number; correo: string; dominio: string };
async function empresa(d: { producto?: string; asignado?: number; aprobada?: boolean; correo?: string; telefono?: string } = {}): Promise<Empresa> {
  const dominio = `e${++n}-${s}.co`;
  const correo = d.correo ?? `info@${dominio}`;
  const r = await sql<{ id: number }>`
    INSERT INTO crm_prospectos (busqueda_id, producto, dominio, url, nombre, ciudad, categoria, telefono, correo, puntos, razones, estado, asignado_a, asunto, cuerpo, aprobado_at)
    VALUES ((SELECT MIN(id) FROM crm_busquedas), ${d.producto ?? "servinomic"}, ${dominio}, 'https://x.co', ${`Empresa ${n} ${s}`}, 'Cali', 'Limpieza', ${d.telefono ?? null}, ${correo}, 60, '["x"]', 'listo',
      ${d.asignado ?? null}, 'turnos', ${`Hola, ${dominio}`}, ${d.aprobada ? new Date() : null}) RETURNING id`;
  return { id: r.rows[0].id, correo, dominio };
}

type Fila = { estado: string; motivo: string | null; oportunidad_id: number | null; aprobado_at: string | null };
const fila = async (e: Empresa) => (await sql<Fila>`SELECT estado, motivo, oportunidad_id, aprobado_at FROM crm_prospectos WHERE id = ${e.id}`).rows[0];
const alas10 = (dia: string) => new Date(`${dia}T15:00:00Z`);
const correr = async (dia: string) => {
  const r = await correoFrio(alas10(dia));
  assert.ok(r.estado !== "sin_buzon");
  return r;
};

/** Hace de cuenta que ya salieron los 30 aprobados, hace tiempo. */
async function pasados(cuantos = CON_APROBACION) {
  await sql`
    INSERT INTO crm_correos_frios (prospecto_id, numero, de, para, asunto, cuerpo, dia, turno, hilo, mensaje_id)
    SELECT p.id, 1, 'x', 'viejo' || p.id || '@x.co', 'x', 'x', '2026-06-01', row_number() OVER (), 'viejo' || p.id, 'viejo' || p.id
    FROM (SELECT id FROM crm_prospectos WHERE estado = 'descartado' ORDER BY id LIMIT ${cuantos}) p`;
}

async function limpiar() {
  [avisos, salidos, bandeja, falla] = [[], [], [], null];
  usarBuzon(async () => buzon);
  await sql`UPDATE crm_usuarios SET activo = FALSE WHERE rol IN ('vendedor', 'dueno')`;
  await sql`DELETE FROM crm_correo_respuestas`;
  await sql`DELETE FROM crm_correos_frios`;
  await sql`DELETE FROM crm_no_contactar`;
  await sql`UPDATE crm_prospectos SET estado = 'descartado' WHERE estado IN ('nuevo', 'listo', 'contactado')`;
  await sql`UPDATE crm_correo_frio_estado SET pausado_at = NULL, pausa_motivo = NULL, reanudado_at = NULL, ultimo_error = NULL`;
}

before(async () => {
  await asegurarEsquema();
  usarEnviador(async (c) => {
    avisos.push(c);
    return true;
  });
  usarModelo(async (prompt) => {
    const texto = prompt.split("TEXTO:")[1];
    if (/se cae el modelo/.test(texto)) throw new Error("Gemini no responde");
    return { clase: /me interesa/.test(texto) ? "interesado" : /cuánto/.test(texto) ? "pregunta" : /ya tenemos/.test(texto) ? "no" : /quizás/.test(texto) ? "dudosa" : "rebote" };
  });
  for (let i = 0; i < CON_APROBACION; i++) await empresa();
});

test("sin buzón conectado lo dice y no intenta nada; desde calidev.dev tampoco", async () => {
  await limpiar();
  const dueno = await persona("dueno");
  const e = await empresa({ aprobada: true });
  usarBuzon(null);
  delete process.env.BUZON_PROSPECCION;
  assert.deepEqual(await correoFrio(alas10("2027-03-01")), { estado: "sin_buzon" });
  assert.equal((await estadoCorreo(dueno)).conectado, false);
  assert.equal((await fila(e)).estado, "listo");
  process.env.BUZON_PROSPECCION = "ventas@calidev.dev";
  await assert.rejects(abrirBuzon(), /calidev\.dev/);
  delete process.env.BUZON_PROSPECCION;
});

test("solo en horario de oficina de Colombia, sin fines de semana ni festivos", async () => {
  await limpiar();
  const e = await empresa({ aprobada: true });
  for (const cuando of ["2027-03-06T15:00:00Z", "2027-03-22T15:00:00Z", "2027-03-01T12:59:00Z", "2027-03-01T22:00:00Z"]) {
    assert.equal((await correoFrio(new Date(cuando))).estado, "fuera_de_horario", cuando);
  }
  assert.equal(salidos.length, 0);
  assert.equal((await correoFrio(new Date("2027-03-01T13:00:00Z"))).estado, "enviado", "a las 8:00 sí");
  assert.equal((await fila(e)).estado, "contactado");
  assert.match(salidos[0].texto, /^Hola, .+\n\nVictor Ramos\nCali Dev/);
});

test("los primeros 30 esperan aprobación, el 31 sale solo, y nunca pasa del tope del día", async () => {
  await limpiar();
  const [dueno, vendedor] = [await persona("dueno"), await persona("vendedor")];
  const lista: Empresa[] = [];
  for (let i = 0; i < 55; i++) lista.push(await empresa());
  await assert.rejects(aprobarCorreo(vendedor, lista[0].id), codigo(403, "sin_permiso"));
  assert.equal((await correr("2027-03-01")).estado, "nada", "sin aprobar no sale ninguno");

  const aprobar = async (desde: number, hasta: number) => {
    for (const e of lista.slice(desde, hasta)) await aprobarCorreo(dueno, e.id);
  };
  await aprobar(0, 29);
  await assert.rejects(aprobarCorreo(dueno, lista[0].id), codigo(409, "ya_cambio"));
  for (const [dia, total] of [["2027-03-01", 10], ["2027-03-02", 20], ["2027-03-03", 29]] as const) {
    for (let i = 0; i < 12; i++) await correr(dia);
    assert.equal(salidos.length, total, dia);
  }
  assert.deepEqual(new Set(salidos.map((x) => x.para)), new Set(lista.slice(0, 29).map((e) => e.correo)), "solo los aprobados");
  await aprobar(29, 30);
  assert.equal((await correr("2027-03-03")).estado, "enviado");
  assert.equal((await correr("2027-03-04")).estado, "enviado", "el 31 ya no pide permiso");
  assert.equal(salidos.length, 31);
  assert.equal(new Set(salidos.map((x) => x.para)).size, 31, "ninguna recibe dos primeros correos");

  // A las dos semanas el tope sube a 20. Las insistencias también cuentan.
  for (let i = 0; i < 23; i++) await correr("2027-03-15");
  assert.equal(salidos.length, 51);
  const e = await estadoCorreo(dueno);
  assert.ok(e.conectado && e.primeros >= CON_APROBACION && !e.pausado_at && e.ultima_at);
});

test("nunca le escribe a despachos, a las que tiene un vendedor ni a quien pidió que no", async () => {
  await limpiar();
  await pasados();
  const [dueno, vendedor] = [await persona("dueno"), await persona("vendedor")];
  const legal = await empresa({ producto: "seirilegal", aprobada: true });
  const suya = await empresa({ asignado: vendedor.usuario.id, aprobada: true });
  const [no, hermana] = [await empresa({ aprobada: true }), await empresa({ aprobada: true })];
  await sql`INSERT INTO crm_no_contactar (valor, motivo) VALUES (${no.dominio}, 'x'), (${hermana.correo}, 'x')`;
  await sql`UPDATE crm_prospectos SET aprobado_at = NULL WHERE id = ${legal.id}`;
  await assert.rejects(aprobarCorreo(dueno, legal.id), codigo(409, "solo_llamada"));
  await assert.rejects(aprobarCorreo(dueno, suya.id), codigo(409, "ya_cambio"));
  await sql`UPDATE crm_prospectos SET aprobado_at = NOW() WHERE id = ${legal.id}`;
  assert.equal((await correr("2027-03-01")).estado, "nada");
  assert.equal(salidos.length, 0);

  // Dos fichas con la misma dirección: solo una recibe el primer correo.
  const una = await empresa();
  await empresa({ correo: una.correo });
  await correr("2027-03-01");
  assert.equal((await correr("2027-03-01")).estado, "nada");
  assert.deepEqual(salidos.map((x) => x.para), [una.correo]);

  // La que ya se aprobó para correo no se le reparte a un vendedor.
  const aprobada = await empresa({ aprobada: true, telefono: "+573001112233" });
  await repartirLeads(alas10("2027-03-02"));
  assert.equal((await sql<{ a: number | null }>`SELECT asignado_a AS a FROM crm_prospectos WHERE id = ${aprobada.id}`).rows[0].a, null);
});

test("insiste una sola vez, a los cinco días hábiles, y nunca si ya contestaron", async () => {
  await limpiar();
  await pasados();
  await persona("dueno");
  const [callada, contesto, ausente] = [await empresa(), await empresa(), await empresa()];
  for (let i = 0; i < 3; i++) await correr("2027-03-01");
  assert.equal(salidos.length, 3);
  llega(contesto.correo, "quizás más adelante, déjenme pensarlo");
  llega(ausente.correo, "Vuelvo el lunes", { asunto: "Respuesta automática: turnos" });

  for (let i = 0; i < 3; i++) assert.equal((await correr("2027-03-05")).estado, "nada", "al cuarto día no");
  for (let i = 0; i < 4; i++) await correr("2027-03-08");
  assert.deepEqual(new Set(salidos.slice(3).map((x) => x.para)), new Set([callada.correo, ausente.correo]));
  assert.equal(salidos[3].hilo, `hilo-${salidos[3].para}`, "en el mismo hilo");
  assert.match(salidos[3].texto, /^Hola de nuevo:[\s\S]+no les escribo más\.\n\nVictor Ramos/);
  for (const dia of ["2027-03-16", "2027-04-20", "2027-06-16"]) assert.equal((await correr(dia)).estado, "nada", "nunca un tercero");
  assert.equal(salidos.length, 5);
});

test("cada respuesta va a donde debe", async () => {
  await limpiar();
  await pasados();
  const [dueno, vendedor] = [await persona("dueno"), await persona("vendedor")];
  const [interesada, pregunta, no, ausente, rebotada, dudosa, caida, vacia] = await Promise.all(Array.from({ length: 8 }, () => empresa()));
  const hermana = await empresa({ correo: `otra@${no.dominio}`, asignado: dueno.usuario.id });
  for (let i = 0; i < 8; i++) await correr("2027-03-01");
  assert.equal(salidos.length, 8);

  llega(interesada.correo, "Sí, me interesa verlo.\n\nEl lun, 1 mar 2027 a las 10:00, Victor (<contacto@buzon-de-prueba.co>) escribió:\n> Hola");
  llega(`gerencia@${pregunta.dominio}`, "¿cuánto vale?", { hilo: "otro-hilo" });
  llega(no.correo, "Gracias, ya tenemos un sistema.");
  llega(ausente.correo, "Estoy de vacaciones", { asunto: "Fuera de la oficina" });
  llega("mailer-daemon@googlemail.com", `No se encontró la dirección ${rebotada.correo}`, { asunto: "Delivery Status Notification (Failure)", hilo: "otro" });
  llega(dudosa.correo, "quizás. ¿de dónde sacaron mi correo?");
  llega(caida.correo, "se cae el modelo");
  llega(vacia.correo, "El lun, 1 mar 2027 a las 10:00, Victor (<contacto@buzon-de-prueba.co>) escribió:\n> me lo dicen y no les escribo más");
  llega("noticias@boletin.com", "Oferta del mes, me interesa");
  const dos = await Promise.all([correr("2027-03-02"), correr("2027-03-02")]);
  assert.deepEqual([...dos[0].errores, ...dos[1].errores], []);

  const f = await fila(interesada);
  assert.equal(f.estado, "respondio");
  const o = (await sql<{ etapa: string; responsable_id: number; persona_id: number }>`SELECT etapa, responsable_id, persona_id FROM crm_oportunidades WHERE id = ${f.oportunidad_id}`).rows[0];
  assert.deepEqual([o.etapa, o.responsable_id], ["con_correo", vendedor.usuario.id]);
  const charla = (await sql<{ sentido: string; cuerpo: string }>`SELECT sentido, cuerpo FROM crm_mensajes WHERE persona_id = ${o.persona_id} ORDER BY sentido`).rows;
  assert.deepEqual(charla.map((m) => m.sentido), ["entrante", "saliente"], "el vendedor ve lo que se escribió y lo que contestó, una vez");
  assert.equal(charla[0].cuerpo, "Sí, me interesa verlo.");
  assert.equal((await fila(pregunta)).estado, "respondio", "contesta otra persona de la misma empresa, en otro hilo");

  assert.deepEqual([(await fila(no)).estado, (await fila(no)).motivo], ["descartado", "Respondió que no."]);
  assert.equal((await fila(hermana)).estado, "descartado", "tampoco a su dominio");
  assert.equal((await fila(ausente)).estado, "contactado");
  assert.deepEqual([(await fila(rebotada)).estado, (await fila(rebotada)).motivo], ["descartado", "El correo rebotó: la dirección no recibe."]);
  for (const e of [dudosa, caida, vacia]) assert.equal((await fila(e)).estado, "contactado", "ante la duda no se descarta a nadie");

  const para = (a: Actor) => avisos.filter((x) => x.para === a.usuario.correo).map((x) => x.asunto.replace(/^Empresa \d+ \d+ /, "")).sort();
  assert.deepEqual(para(vendedor), ["contestó con interés", "contestó con una pregunta"]);
  assert.deepEqual(para(dueno), Array(3).fill("contestó y no está claro qué quiere"));
  assert.equal((await estadoCorreo(dueno)).sin_empresa, 1);
  const ajeno = (await sql<{ texto: string; asunto: string | null }>`SELECT texto, asunto FROM crm_correo_respuestas WHERE prospecto_id IS NULL`).rows[0];
  assert.deepEqual(ajeno, { texto: "", asunto: null }, "de lo que no es de un prospecto no se guarda el contenido");

  // Ya está en Ventas y vuelve a escribir: al historial y aviso, sin abrir otra venta.
  llega(interesada.correo, "me interesa, llámenme mañana");
  await correr("2027-03-03");
  assert.equal((await fila(interesada)).oportunidad_id, f.oportunidad_id);
  assert.equal((await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM crm_mensajes WHERE persona_id = ${o.persona_id}`).rows[0].n, 3);
  const total = avisos.length;
  await correr("2027-03-03");
  assert.equal(avisos.length, total, "lo ya leído no se vuelve a atender");
});

test("lo evidente no se le pregunta al modelo", () => {
  const clase = (texto: string, asunto = "turnos", de = "a@b.co") => claseEvidente({ de, asunto, texto });
  assert.equal(clase("No, gracias."), "no");
  assert.equal(clase("BAJA"), "no");
  assert.equal(clase("sí, por favor"), "interesado");
  assert.equal(clase(""), "dudosa");
  assert.equal(clase("x", "Entrega retrasada (delay)", "mailer-daemon@x.co"), "automatica", "un retraso no es un rebote");
  assert.equal(clase("No tengo claro qué hace, ¿me cuenta?"), null);
});

test("descartar a mano a quien ya se le escribió también es para siempre", async () => {
  await limpiar();
  await pasados();
  const dueno = await persona("dueno");
  const e = await empresa();
  await correr("2027-03-01");
  await assert.rejects(marcarEnviado(dueno, e.id), codigo(409, "lo_lleva_el_sistema"));
  await descartarProspecto(dueno, e.id, "Llamó y pidió que no");
  assert.ok((await sql`SELECT 1 FROM crm_no_contactar WHERE valor = ${e.dominio}`).rows[0]);
  assert.equal((await correr("2027-03-08")).estado, "nada");
});

test("varias corridas a la vez no le escriben dos veces a nadie ni pasan del tope", async () => {
  await limpiar();
  await pasados(29);
  const [a, b] = [await empresa({ aprobada: true }), await empresa({ aprobada: true })];
  for (let i = 0; i < 4; i++) await empresa();
  for (let i = 0; i < 3; i++) await Promise.all(Array.from({ length: 4 }, () => correr("2027-03-01")));
  const para = salidos.map((x) => x.para);
  assert.equal(new Set(para).size, para.length, "sin envío doble");
  assert.ok(para.includes(a.correo) && para.includes(b.correo));
  const antes = salidos.length;
  await Promise.all(Array.from({ length: 6 }, () => correr("2027-03-08")));
  await Promise.all(Array.from({ length: 6 }, () => correr("2027-03-08")));
  const segundos = salidos.slice(antes).filter((x) => x.hilo).map((x) => x.para);
  assert.equal(new Set(segundos).size, segundos.length, "sin insistencia doble");
});

test("tres rebotes entre los últimos 40 detienen el envío hasta que alguien lo reanude", async () => {
  await limpiar();
  await pasados();
  const [dueno, vendedor] = [await persona("dueno"), await persona("vendedor")];
  const malas = [await empresa(), await empresa(), await empresa()];
  for (let i = 0; i < 3; i++) await correr("2027-03-01");
  for (const m of malas.slice(0, 2)) llega("mailer-daemon@x.co", m.correo, { hilo: `hilo-${m.correo}` });
  await empresa();
  assert.equal((await correr("2027-03-01")).estado, "enviado", "con dos sigue");
  llega("mailer-daemon@x.co", malas[2].correo, { hilo: `hilo-${malas[2].correo}` });
  await empresa();
  assert.equal((await correr("2027-03-01")).estado, "pausado");
  assert.equal((await correr("2027-03-01")).estado, "pausado");
  assert.equal(avisos.filter((x) => x.asunto === "El correo a prospectos se detuvo").length, 1, "avisa una vez");
  assert.match((await estadoCorreo(dueno)).pausa_motivo ?? "", /Rebotaron 3/);

  await assert.rejects(pausarCorreo(vendedor, false), codigo(403, "sin_permiso"));
  await pausarCorreo(dueno, false);
  assert.equal((await correr("2027-03-01")).estado, "enviado", "reanudado, no se vuelve a frenar por los mismos");
  await pausarCorreo(dueno, true);
  await empresa();
  assert.equal((await correr("2027-03-02")).estado, "pausado");
});

test("si un envío falla no se reintenta: vuelve a «Por enviar» con su error y sin aprobación", async () => {
  await limpiar();
  await pasados();
  const dueno = await persona("dueno");
  const e = await empresa({ aprobada: true });
  falla = "Gmail no responde";
  assert.equal((await correr("2027-03-01")).estado, "fallo");
  assert.deepEqual([(await fila(e)).estado, (await fila(e)).aprobado_at], ["listo", null]);
  assert.match((await estadoCorreo(dueno)).ultimo_error ?? "", /Gmail no responde/);
  falla = null;
  assert.equal((await correr("2027-03-01")).estado, "nada", "pudo haber salido: decide una persona");
  await assert.rejects(aprobarCorreo(dueno, e.id), codigo(409, "solo_a_mano"));
  assert.equal((await marcarEnviado(dueno, e.id)).estado, "contactado");

  // Aprobar lo que nunca saldría la dejaría esperando para siempre, sin vendedor.
  const misma = await empresa({ correo: e.correo });
  const conocida = await empresa();
  await crearPersona(dueno, { nombre: "Ya la conocemos", correo: conocida.correo });
  const libre = await empresa();
  for (const x of [misma, conocida]) await assert.rejects(aprobarCorreo(dueno, x.id), codigo(409, "solo_a_mano"));
  assert.deepEqual([...(await soloAMano([misma.id, conocida.id, libre.id])).keys()].sort((x, y) => x - y), [misma.id, conocida.id]);
  assert.ok((await aprobarCorreo(dueno, libre.id)).aprobado_at);
  await sql`UPDATE crm_prospectos SET estado = 'descartado' WHERE id = ANY(${[misma.id, conocida.id, libre.id]}::int[])`;

  // La corrida murió entre reservar y enviar.
  const cortada = await empresa();
  await sql`UPDATE crm_prospectos SET estado = 'contactado' WHERE id = ${cortada.id}`;
  await sql`INSERT INTO crm_correos_frios (prospecto_id, numero, de, para, asunto, cuerpo, dia, turno, created_at) VALUES (${cortada.id}, 1, 'x', ${cortada.correo}, 'x', 'x', '2027-03-01', 9, NOW() - INTERVAL '11 minutes')`;
  await correr("2027-03-02");
  assert.equal((await fila(cortada)).estado, "listo");

  // Tres fallos en un día: se deja para mañana.
  falla = "Gmail no responde";
  for (let i = 0; i < 4; i++) await empresa();
  const r = [];
  for (let i = 0; i < 4; i++) r.push((await correr("2027-03-03")).estado);
  assert.deepEqual(r, ["fallo", "fallo", "fallo", "nada"]);
});
