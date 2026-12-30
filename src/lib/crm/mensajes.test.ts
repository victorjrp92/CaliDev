import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { asegurarEsquema } from "./esquema";
import { crearPlantilla, enviarCorreoA, limpiarRespuesta, listarMensajes, listarPlantillas, marcarBaja, personaDeToken, quitarBaja, recibirCorreo, sinCita, tokenBaja } from "./mensajes";
import { crearPersona, lineaDeTiempo } from "./personas";
import { firmaValida, firmar, type Recibido, type Salida, usarTransporte } from "./resend";
import { crearUsuario } from "./usuarios";

/**
 * Correo 1:1 del CRM (spec-vendedor §4 y §8): sale con el remitente de quien
 * escribe, la respuesta vuelve a su hilo una sola vez, la baja se respeta
 * para todos y el webhook sin firma válida no entra.
 *   SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/mensajes.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
process.env.CORREO_RESPUESTAS_DOMINIO = "r.calidev.dev";
let n = 0;
const salidas: Salida[] = [];
const recibidos = new Map<string, Recibido>();
let falla = false;
usarTransporte({
  async enviar(x) {
    if (falla) throw new Error("Resend respondió 500: caído");
    salidas.push(x);
    return { id: `re_${s}_${salidas.length}` };
  },
  async leerRecibido(id) {
    const r = recibidos.get(id);
    if (!r) throw new Error(`no hay ${id}`);
    return r;
  },
});

const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};

async function usuario(rol: "dueno" | "vendedor" | "agente", correo?: string): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: `Andrés ${rol} ${++n}`, correo: correo ?? `msj${n}+${s}@prueba.dev`, tipo: rol === "agente" ? "agente" : "humano", rol });
  return { usuario, origen: "ui", alcances: null, claveId: null };
}

const persona = async (a: Actor, correo: string | null = `cli${++n}+${s}@prueba.dev`) =>
  crearPersona(a, { nombre: `Lucía Ortiz ${n}`, correo, empresa: `Lavandería ${n} ${s}`, origen: "prueba" });

function webhook(emailId: string, de: string, para: string, texto: string, asunto = "Re: Propuesta") {
  recibidos.set(emailId, { id: emailId, de, para: [para], asunto, texto, html: null, messageId: `<${emailId}@x>` });
  return { type: "email.received", data: { email_id: emailId, from: de, to: [para], received_for: [para], subject: asunto } };
}

test("envío: remitente de quien escribe, Reply-To al hilo, variables, baja en el pie; agente y sin correo no", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor", `andres${n + 1}.${s}@calidev.dev`);
  const p = await persona(dueno);

  const m = await enviarCorreoA(vend, { personaId: p.id, asunto: "Propuesta para {empresa}", cuerpo: "Hola {nombre}, soy {vendedor}." });
  assert.equal(m.estado, "enviado");
  assert.equal(m.sentido, "saliente");
  const x = salidas.at(-1)!;
  assert.equal(x.de, `${vend.usuario.nombre} · Calidev <${vend.usuario.correo}>`);
  assert.equal(x.responderA, `r+${m.hilo}@r.calidev.dev`);
  assert.equal(x.para, p.correo);
  assert.equal(x.asunto, `Propuesta para ${p.empresa}`);
  assert.match(x.texto, /^Hola Lucía, soy Andrés\./);
  assert.ok(x.texto.includes(`/baja/${tokenBaja(p.id)}`), "el pie lleva el enlace de baja");
  assert.ok(x.cabeceras?.["List-Unsubscribe"]?.includes(`t=${tokenBaja(p.id)}`), "baja de un clic");
  assert.equal(m.proveedor_id, `re_${s}_${salidas.length}`);

  // Responder en el mismo hilo.
  const r = await enviarCorreoA(vend, { personaId: p.id, asunto: "Re: Propuesta", cuerpo: "Te sigo", hilo: m.hilo });
  assert.equal(r.hilo, m.hilo);
  await assert.rejects(enviarCorreoA(vend, { personaId: (await persona(dueno)).id, asunto: "x", cuerpo: "y", hilo: m.hilo }), codigo(400, "campo_invalido"));

  const agente = await usuario("agente");
  await assert.rejects(enviarCorreoA(agente, { personaId: p.id, asunto: "x", cuerpo: "y" }), codigo(403, "sin_permiso"));
  const sinCorreo = await persona(dueno, null);
  await assert.rejects(enviarCorreoA(vend, { personaId: sinCorreo.id, asunto: "x", cuerpo: "y" }), codigo(400, "sin_correo"));
  await assert.rejects(enviarCorreoA(vend, { personaId: p.id, asunto: "", cuerpo: "y" }), codigo(400, "campo_requerido"));

  // Remitente de otro dominio: el genérico, y sin subdominio de respuestas no hay Reply-To.
  delete process.env.CORREO_RESPUESTAS_DOMINIO;
  await enviarCorreoA(dueno, { personaId: p.id, asunto: "Hola", cuerpo: "Hola" });
  assert.equal(salidas.at(-1)!.de, "Calidev <hola@calidev.dev>");
  assert.equal(salidas.at(-1)!.responderA, null);
  process.env.CORREO_RESPUESTAS_DOMINIO = "r.calidev.dev";
});

test("si Resend falla: 502 y el correo queda en el historial como fallido", async () => {
  await asegurarEsquema();
  const vend = await usuario("vendedor");
  const p = await persona(vend);
  falla = true;
  try {
    await assert.rejects(enviarCorreoA(vend, { personaId: p.id, asunto: "Hola", cuerpo: "Texto que no se pierde" }), codigo(502, "correo_fallo"));
  } finally {
    falla = false;
  }
  const [m] = await listarMensajes(vend, { personaId: p.id });
  assert.equal(m.estado, "fallo");
  assert.equal(m.cuerpo, "Texto que no se pierde");
  assert.match(m.error ?? "", /caído/);
});

test("baja: 409 para todos (también el dueño); el token no sirve para otra persona; quitarla solo el dueño con motivo", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  const p = await persona(dueno);
  assert.equal(personaDeToken(tokenBaja(p.id)), p.id);
  const [, firma] = tokenBaja(p.id).split(".");
  assert.equal(personaDeToken(`${p.id + 1}.${firma}`), null, "cambiar el número invalida el token");

  await marcarBaja(null, p.id, "comercial", "enlace de baja del correo");
  await assert.rejects(enviarCorreoA(vend, { personaId: p.id, asunto: "x", cuerpo: "y" }), codigo(409, "con_baja"));
  await assert.rejects(enviarCorreoA(dueno, { personaId: p.id, asunto: "x", cuerpo: "y" }), codigo(409, "con_baja"));
  // Un aviso de servicio sí sale: la baja es de lo comercial.
  assert.equal((await enviarCorreoA(dueno, { personaId: p.id, asunto: "Tu app", cuerpo: "Aviso", categoria: "servicio" })).estado, "enviado");
  assert.ok(!salidas.at(-1)!.texto.includes("/baja/"), "un aviso de servicio no lleva baja comercial");

  await assert.rejects(quitarBaja(vend, p.id, "comercial", "me lo pidió"), codigo(403, "sin_permiso"));
  await assert.rejects(quitarBaja(dueno, p.id, "comercial", ""), codigo(400, "campo_requerido"));
  await quitarBaja(dueno, p.id, "comercial", "Nos volvió a escribir pidiendo información");
  assert.equal((await enviarCorreoA(vend, { personaId: p.id, asunto: "x", cuerpo: "y" })).estado, "enviado");
});

test("webhook: la firma se verifica (cuerpo, tiempo y secreto)", () => {
  const secreto = `whsec_${Buffer.from(`secreto-de-prueba-${s}`).toString("base64")}`;
  const cuerpo = JSON.stringify({ type: "email.received", data: { email_id: "x" } });
  const ts = String(Math.floor(Date.now() / 1000));
  const firma = firmar(secreto, "msg_1", ts, cuerpo);
  assert.equal(firmaValida(secreto, { id: "msg_1", timestamp: ts, firma }, cuerpo), true);
  assert.equal(firmaValida(secreto, { id: "msg_1", timestamp: ts, firma: `v1,otra ${firma}` }, cuerpo), true, "varias firmas, una vale");
  assert.equal(firmaValida(secreto, { id: "msg_1", timestamp: ts, firma }, cuerpo.replace("x", "y")), false, "cuerpo cambiado");
  assert.equal(firmaValida(secreto, { id: "msg_2", timestamp: ts, firma }, cuerpo), false, "otro id");
  assert.equal(firmaValida(`whsec_${Buffer.from("otro").toString("base64")}`, { id: "msg_1", timestamp: ts, firma }, cuerpo), false, "otro secreto");
  const viejo = String(Math.floor(Date.now() / 1000) - 600);
  assert.equal(firmaValida(secreto, { id: "msg_1", timestamp: viejo, firma: firmar(secreto, "msg_1", viejo, cuerpo) }, cuerpo), false, "repetido 10 min después");
  assert.equal(firmaValida("", { id: "msg_1", timestamp: ts, firma }, cuerpo), false, "sin secreto configurado no entra nada");
});

test("entrante: vuelve a su hilo una vez, sin lo citado; desconocido crea persona y lead; «BAJA» da de baja", async () => {
  await asegurarEsquema();
  const vend = await usuario("vendedor");
  const p = await persona(vend);
  const m = await enviarCorreoA(vend, { personaId: p.id, asunto: "Propuesta", cuerpo: "Va la propuesta" });

  const ev = webhook(`in_${s}_1`, `Lucía <${p.correo}>`, `r+${m.hilo}@r.calidev.dev`, "Me interesa, ¿hablamos el viernes?\n\nEl lun, 8 dic 2026 a las 10:00, Andrés escribió:\n> Va la propuesta");
  const r1 = await recibirCorreo(ev);
  assert.equal(r1.estado, "guardado");
  assert.equal((await recibirCorreo(ev)).estado, "repetido", "Resend reintenta: no se duplica");
  const hilo = await listarMensajes(vend, { hilo: m.hilo });
  assert.equal(hilo.length, 2);
  assert.equal(hilo[1].sentido, "entrante");
  assert.equal(hilo[1].persona_id, p.id);
  assert.equal(hilo[1].cuerpo, "Me interesa, ¿hablamos el viernes?");
  const t = await lineaDeTiempo(p.id);
  assert.ok(t.some((h) => h.tipo === "correo_entrante" && h.titulo.startsWith("Respondió")), "la respuesta está en la línea de tiempo");
  assert.ok(t.some((h) => h.tipo === "correo" && h.titulo.includes("Propuesta")));

  // Escribe alguien que no conocemos: nace la persona y su lead.
  const desconocido = `nuevo${n}+${s}@prueba.dev`;
  const r2 = await recibirCorreo(webhook(`in_${s}_2`, `Pedro Gómez <${desconocido}>`, "hola@r.calidev.dev", "Quiero info", "Info"));
  assert.equal(r2.estado, "guardado");
  const nueva = (await sql<{ nombre: string; origen: string }>`SELECT nombre, origen FROM crm_personas WHERE id = ${r2.persona_id!}`).rows[0];
  assert.equal(nueva.nombre, "Pedro Gómez");
  const lead = (await sql<{ etapa: string; proximo_paso: string }>`SELECT etapa, proximo_paso FROM crm_oportunidades WHERE persona_id = ${r2.persona_id!}`).rows[0];
  assert.equal(lead.etapa, "nuevo");
  assert.equal(lead.proximo_paso, "Responder el correo");

  // Responde «BAJA»: queda de baja y ya no se le escribe.
  const r3 = await recibirCorreo(webhook(`in_${s}_3`, p.correo!, `r+${m.hilo}@r.calidev.dev`, "BAJA\n\n> Va la propuesta"));
  assert.equal(r3.baja, true);
  await assert.rejects(enviarCorreoA(vend, { personaId: p.id, asunto: "x", cuerpo: "y" }), codigo(409, "con_baja"));

  assert.equal((await recibirCorreo({ type: "email.sent", data: { email_id: "x" } })).estado, "ignorado");
  assert.equal(limpiarRespuesta("Hola\nOn Mon, Dec 8, 2026 at 10:00 AM Andrés <a@b.co> wrote:\n> viejo"), "Hola");
  const soloCita = "El lun, 1 mar 2027 a las 10:00, Andrés (<a@b.co>) escribió:\n> no les escribo más";
  assert.equal(sinCita(soloCita), "", "lo que escribimos nosotros no cuenta como respuesta");
  assert.equal(limpiarRespuesta(soloCita), soloCita, "en el historial se guarda algo");
});

test("plantillas: sembradas desde la guía de etapas; editarlas solo dueño o socia", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  const ps = await listarPlantillas(vend, { canal: "correo" });
  const propuesta = ps.find((x) => x.clave === "venta:propuesta");
  assert.ok(propuesta, "la de propuesta existe");
  assert.match(propuesta!.cuerpo, /\{nombre\}/);
  assert.equal(ps.find((x) => x.clave === "cliente:sin_uso")?.categoria, "servicio");
  await assert.rejects(crearPlantilla(vend, { nombre: "Mía", asunto: "x", cuerpo: "y" }), codigo(403, "sin_permiso"));
  const nueva = await crearPlantilla(dueno, { nombre: `Seguimiento ${s}`, asunto: "¿Seguimos?", cuerpo: "Hola {nombre}" });
  assert.equal(nueva.canal, "correo");
  const n1 = (await listarPlantillas(vend)).length;
  assert.equal((await listarPlantillas(vend)).length, n1, "sembrar dos veces no duplica");
});
