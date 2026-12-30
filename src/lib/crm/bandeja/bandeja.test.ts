import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { sql } from "@/lib/db";
import { asegurarEsquema as asegurarSocial, fijarAjuste } from "@/lib/social/db";
import { usarInstagram } from "@/lib/social/responder";
import type { Actor } from "../actor";
import { usarModelo } from "../agentes/modelo";
import { asegurarEsquema } from "../esquema";
import { lineaDeTiempo } from "../personas";
import { usarEnviador } from "../prospeccion/reparto";
import { usarTransporte } from "../resend";
import { sincronizar } from "../sincronizar";
import { crearUsuario } from "../usuarios";
import { asignarConversacion, cerrarEspera, estadoCanales, pausarCanal, pausarConversacion, quienesAtienden, responder } from "./acciones";
import { atender } from "./asistente";
import { conversacion, listarConversaciones } from "./conversaciones";
import { type AvisoWhatsApp, firmarWhatsApp, firmaWhatsAppValida, recibirWhatsApp, retoWhatsApp, usarWhatsApp } from "./whatsapp";

const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const VARIABLES = { WHATSAPP_TOKEN: "t", WHATSAPP_NUMERO_ID: "555", WHATSAPP_APP_SECRET: "secreto", WHATSAPP_VERIFICACION: "palabra" };
const conectar = () => Object.assign(process.env, VARIABLES);
const desconectar = () => { for (const k of Object.keys(VARIABLES)) delete process.env[k]; };
const codigo = (estado: number, c: string) => (e: { estado?: number; codigo?: string }) => e.estado === estado && e.codigo === c;

/** Lo que salió de verdad por cada vía. */
const wa: { para: string; texto: string; id: string }[] = [];
const ig: { igsid: string; texto: string }[] = [];
const correos: { para: string; asunto: string; texto: string }[] = [];
const correosClientes: string[] = [];
let modelo: () => Record<string, unknown> = () => ({ accion: "responder", respuesta: "Organiza los turnos y los pagos de tu equipo." });
let preguntas = 0;

let duena: Actor, ana: Actor, beto: Actor;
let n = 0;
const nuevoNumero = () => `57${String(3_000_000_000 + (Number(s.slice(-7)) * 100 + ++n) % 1_000_000_000)}`;
let k = 0;
const aviso = (de: string, texto: string, mas: { id?: string; hace?: number; numeroId?: string; tipo?: string } = {}): AvisoWhatsApp => ({
  entry: [{ changes: [{ field: "messages", value: {
    metadata: { phone_number_id: mas.numeroId ?? "555" }, contacts: [{ wa_id: de, profile: { name: `Cliente ${de.slice(-4)}` } }],
    messages: [{ id: mas.id ?? `wamid.${s}.${++k}`, from: de, timestamp: String(Math.floor((Date.now() - (mas.hace ?? 0)) / 1000)), ...(mas.tipo ? { type: mas.tipo } : { type: "text", text: { body: texto } }) }],
  } }] }],
});
const estado = (id: string, status: string, hace = 0, errors?: { code: number; title: string }[]): AvisoWhatsApp => ({
  entry: [{ changes: [{ value: { metadata: { phone_number_id: "555" }, statuses: [{ id, status, timestamp: String(Math.floor((Date.now() - hace) / 1000)), errors }] } }] }],
});
/** Llega un mensaje y el asistente lo atiende, como hace el webhook. */
async function llega(de: string, texto: string, mas: Parameters<typeof aviso>[2] = {}) {
  const { nuevos } = await recibirWhatsApp(aviso(de, texto, mas));
  for (const x of nuevos) await atender(x.conversacionId, x.mensajeId, 0);
  return nuevos[0];
}
const enviados = (de: string) => wa.filter((x) => x.para === de).map((x) => x.texto);

before(async () => {
  conectar();
  await asegurarEsquema();
  // /social le añade una columna a `leads`, que en la base real ya existe (mismas columnas que en sincronizar.test.ts).
  await sql`
    CREATE TABLE IF NOT EXISTS leads (
      id SERIAL PRIMARY KEY, campaign TEXT NOT NULL DEFAULT 'directo', name TEXT NOT NULL, company TEXT,
      whatsapp TEXT NOT NULL, email TEXT, role TEXT, staff TEXT, urgency TEXT, completed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW())`;
  await asegurarSocial();
  await fijarAjuste("simulacion", "0"); // nace en simulación: así el agente de Instagram no atiende
  const humano = async (nombre: string, rol: string): Promise<Actor> => ({
    usuario: (await crearUsuario(null, { nombre, correo: `${nombre.toLowerCase()}-${s}@prueba.test`, tipo: "humano", rol })).usuario, origen: "ui", alcances: null, claveId: null,
  });
  [duena, ana, beto] = [await humano("Marta", "dueno"), await humano("Ana", "vendedor"), await humano("Beto", "vendedor")];
  usarWhatsApp(async (para, texto) => { const id = `wamid.salida.${s}.${wa.length}`; wa.push({ para, texto, id }); return id; });
  usarInstagram(async (igsid, texto) => { ig.push({ igsid, texto }); });
  usarEnviador(async (c) => { correos.push({ para: c.para, asunto: c.asunto, texto: c.texto }); return true; });
  usarTransporte({ enviar: async (x) => { correosClientes.push(JSON.stringify(x)); return { id: `re-${s}-${correosClientes.length}` }; }, leerRecibido: async () => { throw new Error("no se usa"); } });
  usarModelo(async () => { preguntas++; return modelo(); });
});
after(() => { usarWhatsApp(null); usarInstagram(null); usarEnviador(null); usarTransporte(null); usarModelo(null); desconectar(); });

test("webhook: solo vale la firma de Meta y nuestra palabra", () => {
  const crudo = '{"entry":[]}';
  assert.ok(firmaWhatsAppValida(crudo, firmarWhatsApp(crudo, "secreto")));
  assert.ok(!firmaWhatsAppValida(crudo, firmarWhatsApp(crudo, "otro")));
  assert.ok(!firmaWhatsAppValida(`${crudo} `, firmarWhatsApp(crudo, "secreto")));
  assert.ok(!firmaWhatsAppValida(crudo, null));
  const reto = (t: string) => retoWhatsApp(new URLSearchParams({ "hub.mode": "subscribe", "hub.verify_token": t, "hub.challenge": "123" }));
  assert.equal(reto("palabra"), "123");
  assert.equal(reto("otra"), null);
  desconectar();
  assert.ok(!firmaWhatsAppValida(crudo, firmarWhatsApp(crudo, "")));
  assert.equal(reto(""), null);
  conectar();
});

test("un mensaje repetido no duplica ni se contesta dos veces, y lo de otro número no entra", async () => {
  const de = nuevoNumero();
  const a = aviso(de, "Hola, ¿qué hacen?");
  const [uno, dos] = [await recibirWhatsApp(a), await recibirWhatsApp(a)];
  assert.equal(uno.nuevos.length, 1);
  assert.equal(dos.nuevos.length, 0);
  const b = aviso(de, "¿Y cómo funciona?");
  const aLaVez = (await Promise.all([recibirWhatsApp(b), recibirWhatsApp(b)])).flatMap((x) => x.nuevos);
  assert.equal(aLaVez.length, 1, "dos avisos iguales a la vez son un solo mensaje");
  const { conversacionId, mensajeId } = aLaVez[0];
  await Promise.all([atender(conversacionId, mensajeId, 0), atender(conversacionId, mensajeId, 0)]);
  assert.equal(enviados(de).length, 1);
  assert.match(enviados(de)[0], /^Hola, soy el asistente virtual de Cali Dev\. /);

  const otro = nuevoNumero();
  assert.equal((await recibirWhatsApp(aviso(otro, "hola", { numeroId: "999" }))).nuevos.length, 0);
  // Crea una sola persona con su oportunidad.
  const v = (await sql<{ p: number; o: number }>`SELECT COUNT(DISTINCT p.id)::int AS p, COUNT(o.id)::int AS o FROM crm_personas p LEFT JOIN crm_oportunidades o ON o.persona_id = p.id WHERE p.whatsapp = ${de}`).rows[0];
  assert.deepEqual({ ...v }, { p: 1, o: 1 });
});

test("guarda entregado, leído y fallido", async () => {
  const de = nuevoNumero();
  const x = await llega(de, "Hola, ¿para quién es SeiriHost?");
  const enviado = wa.findLast((m) => m.para === de)!;
  const ultimo = async () => (await conversacion(duena, x.conversacionId)).mensajes.at(-1)!;
  assert.deepEqual([(await ultimo()).entregado, (await ultimo()).leido], [false, false]);
  assert.equal((await recibirWhatsApp(estado(enviado.id, "delivered"))).repetir, false);
  assert.deepEqual([(await ultimo()).entregado, (await ultimo()).leido], [true, false]);
  await recibirWhatsApp(estado(enviado.id, "read"));
  assert.equal((await ultimo()).leido, true);
  await recibirWhatsApp(estado(enviado.id, "failed", 0, [{ code: 131026, title: "Message undeliverable" }]));
  assert.match((await ultimo()).fallo!, /undeliverable.*131026/);
  // De un mensaje que aún no está guardado: que Meta repita, pero no para siempre.
  assert.equal((await recibirWhatsApp(estado(`wamid.nadie.${s}`, "delivered"))).repetir, true);
  assert.equal((await recibirWhatsApp(estado(`wamid.nadie.${s}`, "delivered", 10 * 60e3))).repetir, false);
});

test("precio, queja y «quiero hablar con alguien»: avisa, pasa a persona y se calla hasta que se la devuelvan", async () => {
  for (const [texto, motivo] of [["¿Cuánto cuesta?", "Pregunta por el precio"], ["Tengo una queja", "Tiene una queja"], ["quiero hablar con alguien", "Pide hablar con una persona"]]) {
    const de = nuevoNumero();
    const [p0, c0] = [preguntas, correos.length];
    const x = await llega(de, texto);
    assert.equal(preguntas, p0, "esto no lo decide el modelo");
    assert.equal(enviados(de).length, 1);
    assert.match(enviados(de)[0], /una persona del equipo/);
    const nuevosAvisos = correos.slice(c0);
    assert.ok(nuevosAvisos.some((m) => m.para === duena.usuario.correo && m.texto.includes(motivo) && m.texto.includes(`/crm/bandeja/${x.conversacionId}`)));
    let d = await conversacion(duena, x.conversacionId);
    assert.deepEqual([d.atiende_agente, d.pausa_motivo], [false, motivo]);
    assert.ok(d.espera_desde, "el aviso de pase no cuenta como respuesta");

    await llega(de, "¿Y qué productos tienen?");
    assert.equal(enviados(de).length, 1, "callado");
    d = await pausarConversacion(duena, x.conversacionId, false);
    assert.deepEqual([d.atiende_agente, d.pausa_motivo], [true, null]);
    await llega(de, "¿Y qué productos tienen?");
    assert.equal(enviados(de).length, 2, "vuelve a contestar");
  }
});

test("si el modelo duda, falla o escribe algo que no debe, contesta una persona", async () => {
  const casos: [() => Record<string, unknown>, RegExp][] = [
    [() => ({ accion: "pasar", motivo: "Pregunta algo que no sé" }), /Pregunta algo que no sé/],
    [() => ({ accion: "responder", respuesta: "Cuesta $100.000 al mes" }), /habla de dinero/],
    [() => ({ accion: "responder", respuesta: "Mira https://otra.com" }), /enlace que no es nuestro/],
    [() => ({}), /No supo qué contestar/],
    [() => { throw new Error("caído"); }, /no pudo contestar/],
  ];
  const antes = modelo;
  for (const [m, motivo] of casos) {
    modelo = m;
    const de = nuevoNumero();
    const x = await llega(de, "¿Se integra con mi sistema de nómina?");
    assert.match((await conversacion(duena, x.conversacionId)).pausa_motivo!, motivo);
    assert.equal(enviados(de).length, 1);
    assert.match(enviados(de)[0], /una persona del equipo/);
  }
  modelo = antes;
});

test("varios mensajes seguidos: una sola respuesta, y si una persona contesta antes, ninguna", async () => {
  const de = nuevoNumero();
  const a = (await recibirWhatsApp(aviso(de, "Hola"))).nuevos[0];
  const b = (await recibirWhatsApp(aviso(de, "¿qué hacen?"))).nuevos[0];
  await atender(a.conversacionId, a.mensajeId, 0);
  assert.equal(enviados(de).length, 0);
  await atender(b.conversacionId, b.mensajeId, 0);
  assert.equal(enviados(de).length, 1);

  const c = (await recibirWhatsApp(aviso(de, "¿y para hoteles?"))).nuevos[0];
  const antes = modelo;
  modelo = () => ({ accion: "responder", respuesta: "Sí, SeiriHost es para hoteles." });
  usarModelo(async () => { await responder(ana, c.conversacionId, "Hola, soy Ana. Sí, para hoteles está SeiriHost."); return modelo(); });
  await atender(c.conversacionId, c.mensajeId, 0);
  usarModelo(async () => { preguntas++; return modelo(); });
  modelo = antes;
  assert.deepEqual(enviados(de).slice(1), ["Hola, soy Ana. Sí, para hoteles está SeiriHost."]);
});

test("«baja»: silencio y no se le vuelve a escribir, salvo que escriba otra vez", async () => {
  const de = nuevoNumero();
  const x = await llega(de, "BAJA");
  assert.equal(enviados(de).length, 0);
  const d = await conversacion(duena, x.conversacionId);
  assert.deepEqual([d.pausa_motivo, d.espera_desde], ["Pidió la baja", null]);
  await assert.rejects(responder(duena, x.conversacionId, "¿Seguro?"), codigo(409, "con_baja"));
  await sql`UPDATE crm_personas SET baja_whatsapp_at = NOW() - INTERVAL '1 hour' WHERE id = ${d.persona_id}`;
  await llega(de, "Bueno, sí quiero saber más");
  assert.equal(enviados(de).length, 0, "el asistente sigue callado");
  await responder(duena, x.conversacionId, "Claro, cuéntame.");
  assert.equal(enviados(de).length, 1);
});

test("cuando la lleva una persona, un aviso por espera y no uno por mensaje", async () => {
  const de = nuevoNumero();
  const x = await llega(de, "Hola, ¿qué hacen?");
  await responder(ana, x.conversacionId, "Hola, soy Ana.");
  const deAna = () => correos.filter((m) => m.para === ana.usuario.correo && m.asunto.includes(de.slice(-4))).length;
  const c0 = deAna();
  await sql`UPDATE crm_mensajes SET created_at = created_at - INTERVAL '1 minute' WHERE hilo = ${`wa:${de}`}`;
  await llega(de, "Perfecto");
  await llega(de, "¿Me explicas?");
  assert.equal(deAna() - c0, 1);
  assert.equal(enviados(de).length, 2, "el asistente no se mete");
});

test("ventana de 24 horas: WhatsApp e Instagram lo dicen y no dejan enviar", async () => {
  const de = nuevoNumero();
  const x = await llega(de, "hola", { hace: 25 * 3600e3 });
  assert.equal(enviados(de).length, 0);
  const d = await conversacion(ana, x.conversacionId);
  assert.equal(d.puede_escribir, false);
  assert.match(d.motivo_no!, /24 horas/);
  assert.match(d.pausa_motivo!, /24 horas/, "el equipo ve la causa real");
  await assert.rejects(responder(ana, x.conversacionId, "hola"), codigo(409, "no_se_puede_escribir"));
  assert.equal((await conversacion(duena, x.conversacionId)).responsable_id, null, "un intento fallido no la toma");
  await llega(de, "sigo aquí");
  assert.equal((await conversacion(ana, x.conversacionId)).puede_escribir, true);

  const [viejo, nuevo] = [`igv${s}`, `ign${s}`];
  await sql`INSERT INTO social_personas (igsid, usuario, codigo, paso, desde) VALUES (${nuevo}, ${`laura${s}`}, ${`c${s}`}, 'esperando_texto', NOW())`;
  await sql`INSERT INTO social_mensajes (id, igsid, texto, nuestro, ts, origen) VALUES (${`a${s}`}, ${viejo}, 'hola', FALSE, NOW() - INTERVAL '25 hours', 'persona'), (${`b${s}`}, ${nuevo}, 'quiero info', FALSE, NOW() - INTERVAL '1 hour', 'persona')`;
  const lista = await listarConversaciones(ana, { canal: "instagram" });
  const [v, w] = [lista.find((c) => c.clave === viejo)!, lista.find((c) => c.clave === nuevo)!];
  assert.match((await conversacion(ana, v.id)).motivo_no!, /Instagram no deja/);
  await assert.rejects(responder(ana, v.id, "hola"), codigo(409, "no_se_puede_escribir"));
  assert.deepEqual([w.nombre, w.tiene_agente, w.atiende_agente], [`@laura${s}`, true, true]);
  const r = await responder(ana, w.id, "Hola, soy Ana");
  assert.deepEqual(ig, [{ igsid: nuevo, texto: "Hola, soy Ana" }]);
  assert.deepEqual([r.espera_desde, r.atiende_agente, r.responsable_id, r.mensajes.at(-1)!.autor], [null, false, ana.usuario.id, "Equipo"]);
  assert.equal((await sql<{ paso: string }>`SELECT paso FROM social_personas WHERE igsid = ${nuevo}`).rows[0].paso, "revision");
  assert.equal((await pausarConversacion(ana, w.id, false)).atiende_agente, true);
});

test("cada vendedor ve las suyas y las de nadie; el dueño, todas", async () => {
  const x = await llega(nuevoNumero(), "Hola, ¿qué hacen?");
  const id = x.conversacionId;
  const ve = async (a: Actor) => (await listarConversaciones(a)).some((c) => c.id === id);
  assert.deepEqual([await ve(duena), await ve(ana), await ve(beto)], [true, true, true]);

  // Dos la toman a la vez: gana uno.
  const r = await Promise.allSettled([asignarConversacion(ana, id, ana.usuario.id), asignarConversacion(beto, id, beto.usuario.id)]);
  assert.equal(r.filter((y) => y.status === "fulfilled").length, 1);
  const [gana, pierde] = r[0].status === "fulfilled" ? [ana, beto] : [beto, ana];
  assert.deepEqual([await ve(duena), await ve(gana), await ve(pierde)], [true, true, false]);
  await assert.rejects(conversacion(pierde, id), codigo(404, "no_existe"));
  await assert.rejects(responder(pierde, id, "hola"), codigo(404, "no_existe"));
  await assert.rejects(pausarConversacion(pierde, id, true), codigo(404, "no_existe"));
  await assert.rejects(cerrarEspera(pierde, id), codigo(404, "no_existe"));
  // La venta que abrió el mensaje también queda a su nombre.
  const v = (await sql<{ r: number }>`SELECT o.responsable_id AS r FROM crm_oportunidades o JOIN crm_conversaciones c ON c.persona_id = o.persona_id WHERE c.id = ${id}`).rows[0];
  assert.equal(v.r, gana.usuario.id);

  // Repartir y el interruptor general son del dueño.
  await assert.rejects(asignarConversacion(gana, id, pierde.usuario.id), codigo(403, "sin_permiso"));
  await assert.rejects(pausarCanal(gana, "whatsapp", true), codigo(403, "sin_permiso"));
  assert.deepEqual(await quienesAtienden(gana), []);
  assert.equal((await asignarConversacion(duena, id, pierde.usuario.id)).responsable_id, pierde.usuario.id);
  assert.deepEqual([await ve(gana), await ve(pierde)], [false, true]);

  // Quien ya no trabaja aquí no la retiene.
  await sql`UPDATE crm_usuarios SET activo = FALSE WHERE id = ${pierde.usuario.id}`;
  assert.equal(await ve(gana), true);
  await sql`UPDATE crm_usuarios SET activo = TRUE WHERE id = ${pierde.usuario.id}`;
});

test("interruptor por canal, y «no hace falta responder»", async () => {
  const antes = await pausarCanal(duena, "whatsapp", true);
  assert.equal(antes.whatsapp.activo, false);
  const de = nuevoNumero();
  const x = await llega(de, "Hola, ¿qué hacen?");
  assert.equal(enviados(de).length, 0);
  assert.equal((await pausarCanal(duena, "whatsapp", false)).whatsapp.activo, true);
  assert.ok((await listarConversaciones(duena, { esperan: true })).some((c) => c.id === x.conversacionId));
  assert.equal((await cerrarEspera(ana, x.conversacionId)).espera_desde, null);
  assert.ok(!(await listarConversaciones(duena, { esperan: true })).some((c) => c.id === x.conversacionId));

  assert.equal((await pausarCanal(duena, "instagram", true)).instagram.activo, false);
  assert.equal((await pausarCanal(duena, "instagram", false)).instagram.activo, true);
  await assert.rejects(pausarCanal(duena, "correo", true), codigo(400, "campo_invalido"));
});

test("si Meta no acepta el mensaje, queda escrito como fallido y sigue esperando", async () => {
  const de = nuevoNumero();
  const x = await llega(de, "¿Cuánto cuesta?");
  usarWhatsApp(async () => { throw new Error("Meta respondió 500"); });
  await assert.rejects(responder(ana, x.conversacionId, "Depende del equipo."), codigo(502, "whatsapp_fallo"));
  usarWhatsApp(async (para, texto) => { const id = `wamid.salida.${s}.${wa.length}`; wa.push({ para, texto, id }); return id; });
  const d = await conversacion(ana, x.conversacionId);
  assert.match(d.mensajes.at(-1)!.fallo!, /500/);
  assert.ok(d.espera_desde);
});

test("sin WhatsApp conectado la bandeja funciona con lo demás y lo dice", async () => {
  const de = nuevoNumero();
  const x = await llega(de, "¿Cuánto cuesta?");
  const p = (await sql<{ id: number }>`INSERT INTO crm_personas (nombre, correo) VALUES ('Correo', ${`c-${s}@cliente.test`}) RETURNING id`).rows[0].id;
  await sql`INSERT INTO crm_mensajes (canal, sentido, persona_id, hilo, de, asunto, cuerpo, estado) VALUES ('correo', 'entrante', ${p}, ${`h${s}`}, ${`c-${s}@cliente.test`}, 'Una duda', '¿Atienden en Cali?', 'recibido')`;
  desconectar();
  try {
    assert.equal((await estadoCanales()).whatsapp.conectado, false);
    const d = await conversacion(ana, x.conversacionId);
    assert.deepEqual([d.motivo_no, d.tiene_agente], ["WhatsApp todavía no está conectado.", false]);
    await assert.rejects(responder(ana, x.conversacionId, "hola"), codigo(409, "no_se_puede_escribir"));
    const c = (await listarConversaciones(ana, { canal: "correo" })).find((y) => y.clave === `h${s}`)!;
    assert.ok(c.espera_desde);
    const r = await responder(ana, c.id, "Sí, estamos en Cali.");
    assert.equal(r.espera_desde, null);
    assert.equal(correosClientes.length, 1);
    assert.match(correosClientes[0], /Re: Una duda/);
  } finally {
    conectar();
  }
});

test("quien escribe por Instagram sin haber comentado entra a los contactos una sola vez y sin venta", async () => {
  const [suelta, ambas] = [`igs${s}`, `iga${s}`];
  await sql`INSERT INTO social_conversaciones (igsid, conversation_id, usuario) VALUES (${suelta}, 'c1', ${`suelta${s}`}), (${ambas}, 'c2', ${`ambas${s}`})`;
  await sql`INSERT INTO social_personas (igsid, usuario, codigo, paso, desde) VALUES (${ambas}, ${`ambas${s}`}, ${`d${s}`}, 'esperando_texto', NOW())`;
  assert.deepEqual((await sincronizar(null)).errores, []);
  await sincronizar(null);
  const r = await sql<{ igsid: string; nombre: string; ventas: number }>`
    SELECT p.igsid, p.nombre, (SELECT COUNT(*)::int FROM crm_oportunidades o WHERE o.persona_id = p.id) AS ventas
    FROM crm_personas p WHERE p.igsid IN (${suelta}, ${ambas}) ORDER BY p.igsid DESC`;
  assert.deepEqual(r.rows.map((x) => [x.igsid, x.nombre]), [[suelta, `@suelta${s}`], [ambas, `@ambas${s}`]]);
  assert.equal(r.rows[0].ventas, 0);
});

test("la ficha de la persona muestra solo las conversaciones que ve cada quien", async () => {
  const x = await llega(nuevoNumero(), "Hola, ¿qué hacen?");
  const { persona_id } = await asignarConversacion(ana, x.conversacionId, ana.usuario.id);
  const cuantos = async (a?: Actor) => (await lineaDeTiempo(persona_id!, 100, a)).filter((h) => h.tipo === "whatsapp").length;
  assert.deepEqual([await cuantos(duena), await cuantos(ana), await cuantos(beto), await cuantos()], [2, 2, 0, 2]);
});
