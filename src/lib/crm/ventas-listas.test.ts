import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { asegurarEsquema } from "./esquema";
import { hoy } from "./hoy";
import { respondieron, semanaVendedor, ventasHoy } from "./hoy-ventas";
import { adivinarMotivoPerdida, normalizarOrigen } from "./listas-venta";
import { crearOportunidad, editarOportunidad, moverEtapa } from "./oportunidades";
import { crearPersona } from "./personas";
import { crearUsuario } from "./usuarios";

/**
 * Ola 3 del vendedor (spec-vendedor §5, §6 y §8): origen y motivo de pérdida
 * de lista cerrada, y su Hoy (respondieron sin contestar, lo que vence hoy,
 * contactos sin oportunidad, su semana).
 *   SUPABASE_DB_URL=… npx tsx --test src/lib/crm/ventas-listas.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
let n = 0;

const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};

async function usuario(rol: "dueno" | "vendedor"): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: `Mateo ${rol} ${++n}`, correo: `vl${n}+${s}@prueba.dev`, tipo: "humano", rol });
  return { usuario, origen: "ui", alcances: null, claveId: null };
}
const persona = (a: Actor) => crearPersona(a, { nombre: `Rosa Díaz ${++n}`, correo: `rosa${n}+${s}@prueba.dev`, empresa: `Panadería ${n} ${s}` });
const manana = () => new Date(Date.now() + 864e5).toISOString();
const op = (a: Actor, personaId: number, d: { origen?: string; responsableId?: number; at?: string } = {}) =>
  crearOportunidad(a, { titulo: `Venta ${++n} ${s}`, personaId, proximoPaso: "Llamar", proximoPasoAt: d.at ?? manana(), origen: d.origen, responsableId: d.responsableId });

/** Un mensaje con su hora, sin pasar por Resend. */
async function mensaje(personaId: number, sentido: "saliente" | "entrante", minutosAtras: number, o: { autor?: number; estado?: string } = {}) {
  await sql`
    INSERT INTO crm_mensajes (canal, sentido, categoria, persona_id, autor_id, hilo, de, para, asunto, cuerpo, estado, created_at)
    VALUES ('correo', ${sentido}, 'comercial', ${personaId}, ${o.autor ?? null}, ${`h${personaId}`}, 'x@x.dev', 'y@y.dev', 'Asunto', 'Texto',
      ${o.estado ?? (sentido === "entrante" ? "recibido" : "enviado")}, NOW() - ${`${minutosAtras} minutes`}::interval)`;
}

test("origen y motivo de pérdida: lista cerrada; lo escrito a mano se normaliza y no se pierde", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const p = await persona(dueno);

  const web = await op(dueno, p.id, { origen: "Formulario de contacto" });
  assert.equal(web.origen, "web");
  assert.equal(web.origen_detalle, "Formulario de contacto", "el texto original queda");
  const ref = await op(dueno, p.id, { origen: "referido" });
  assert.equal(ref.origen, "referido");
  assert.equal(ref.origen_detalle, null, "una clave no se guarda dos veces");
  const raro = await op(dueno, p.id, { origen: "TikTok" });
  assert.equal(raro.origen, "otro");
  assert.equal(raro.origen_detalle, "TikTok");
  assert.equal((await op(dueno, p.id)).origen, null);

  // A mano, solo de la lista; elegirlo borra el texto de antes.
  await assert.rejects(editarOportunidad(dueno, raro.id, { origen: "feria" }), codigo(400, "campo_invalido"));
  const ev = await editarOportunidad(dueno, raro.id, { origen: "evento" });
  assert.equal(ev.origen, "evento");
  assert.equal(ev.origen_detalle, null);

  assert.equal(normalizarOrigen("Instagram"), "instagram");
  assert.equal(normalizarOrigen("Prospección DataForSEO"), "prospeccion");
  assert.equal(normalizarOrigen("  "), null);

  // Perder: clave de la lista; «otro» pide cuál.
  await assert.rejects(moverEtapa(dueno, web.id, { a: "perdido" }), codigo(400, "regla_etapa"));
  await assert.rejects(moverEtapa(dueno, web.id, { a: "perdido", motivoPerdida: "caro" }), codigo(400, "regla_etapa"), "texto sin clave");
  await assert.rejects(moverEtapa(dueno, web.id, { a: "perdido", motivoPerdidaClave: "caro" }), codigo(400, "regla_etapa"), "clave fuera de la lista");
  await assert.rejects(moverEtapa(dueno, web.id, { a: "perdido", motivoPerdidaClave: "otro" }), codigo(400, "regla_etapa"), "otro sin detalle");
  const perdida = await moverEtapa(dueno, web.id, { a: "perdido", motivoPerdidaClave: "precio", motivoPerdida: "Pidió 30 %" });
  assert.equal(perdida.motivo_perdida_clave, "precio");
  assert.equal(perdida.motivo_perdida, "Precio: Pidió 30 %");
  const otra = await moverEtapa(dueno, ref.id, { a: "perdido", motivoPerdidaClave: "otro", motivoPerdida: "Cerró el local" });
  assert.equal(otra.motivo_perdida, "Cerró el local");
  // Reabrirla limpia el motivo.
  const reabierta = await moverEtapa(dueno, ref.id, { a: "nuevo", proximoPaso: "Volver a llamar", proximoPasoAt: manana() });
  assert.equal(reabierta.motivo_perdida_clave, null);

  // La base también lo exige (por si alguien escribe sin pasar por aquí). Se mira que las restricciones
  // existan en vez de provocar el error: el PGlite de pruebas cruza la respuesta siguiente a un error.
  const checks = (await sql<{ conname: string }>`
    SELECT conname FROM pg_constraint WHERE conname IN ('crm_oportunidad_origen', 'crm_oportunidad_motivo_clave')`).rows.map((r) => r.conname).sort();
  assert.deepEqual(checks, ["crm_oportunidad_motivo_clave", "crm_oportunidad_origen"]);

  assert.equal(adivinarMotivoPerdida("Le pareció caro"), "precio");
  assert.equal(adivinarMotivoPerdida("Sigue con su Excel"), "ya_tiene");
  assert.equal(adivinarMotivoPerdida("Marcada perdida en el panel viejo"), "otro");
});

test("Hoy del vendedor: respondieron sin contestar (lo suyo y lo de nadie), vence hoy, sin oportunidad y su semana", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  const otro = await usuario("vendedor");

  const [a, b, d, e, g, k] = [await persona(dueno), await persona(dueno), await persona(dueno), await persona(dueno), await persona(dueno), await persona(dueno)];
  const opA = await op(dueno, a.id, { responsableId: vend.usuario.id });
  await op(dueno, b.id, { responsableId: otro.usuario.id });
  await op(dueno, d.id, { responsableId: vend.usuario.id });
  await op(dueno, e.id, { responsableId: vend.usuario.id });
  await op(dueno, g.id); // sin responsable: de nadie
  await op(dueno, k.id, { responsableId: vend.usuario.id });

  await mensaje(a.id, "saliente", 120, { autor: vend.usuario.id });
  await mensaje(a.id, "entrante", 90); // A respondió hace 90 min: le debe
  await mensaje(b.id, "entrante", 80); // B es del otro vendedor
  await mensaje(d.id, "saliente", 70, { autor: vend.usuario.id });
  await mensaje(d.id, "entrante", 60);
  await mensaje(d.id, "saliente", 50, { autor: vend.usuario.id }); // a D ya le contestó
  await mensaje(e.id, "entrante", 40);
  await mensaje(e.id, "saliente", 30, { autor: vend.usuario.id, estado: "fallo" }); // la respuesta a E no salió: sigue debiendo
  await mensaje(g.id, "entrante", 20); // G no es de nadie: le toca a quien lo vea
  await mensaje(k.id, "entrante", 10); // K es suya y él nunca le escribió (llegó sola)

  const ids = (r: { persona_id: number }[]) => r.map((x) => x.persona_id).filter((id) => [a.id, b.id, d.id, e.id, g.id, k.id].includes(id));
  assert.deepEqual(ids(await respondieron({ yo: vend.usuario.id, mias: true, limite: 100000 })), [a.id, e.id, g.id, k.id], "lo suyo y lo de nadie, el más viejo primero");
  assert.deepEqual(ids(await respondieron({ yo: vend.usuario.id, mias: false, limite: 100000 })), [a.id, b.id, e.id, g.id, k.id], "el equipo ve también lo del otro");
  const fila = (await respondieron({ yo: vend.usuario.id, mias: true, limite: 100000 })).find((x) => x.persona_id === a.id)!;
  assert.equal(fila.oportunidad_id, opA.id, "lleva a la oportunidad");

  // Vence hoy: lo suyo, más tarde hoy; lo vencido y lo del otro no.
  const ahora = new Date();
  const fin = new Date(ahora.getTime() + 3 * 3600e3);
  const enUnaHora = new Date(ahora.getTime() + 3600e3).toISOString();
  const suya = await op(dueno, a.id, { responsableId: vend.usuario.id, at: enUnaHora });
  const ajena = await op(dueno, b.id, { responsableId: otro.usuario.id, at: enUnaHora });
  const vencida = await op(dueno, a.id, { responsableId: otro.usuario.id, at: new Date(ahora.getTime() - 3600e3).toISOString() });
  const vencidaMia = await op(dueno, a.id, { responsableId: vend.usuario.id, at: new Date(ahora.getTime() - 3600e3).toISOString() });
  // Con más de 200 vencidas viejas de otro, lo suyo de hoy y lo suyo vencido siguen saliendo (el tope no se los come).
  await sql`
    INSERT INTO crm_oportunidades (titulo, etapa, proximo_paso, proximo_paso_at, responsable_id)
    SELECT ${`Vieja ${s}`}, 'nuevo', 'Llamar', NOW() - (g || ' days')::interval, ${otro.usuario.id} FROM generate_series(1, 210) g`;
  // Y más de 100 vencidas viejas sin responsable (los leads sincronizados de IG): en «Mi día» lo suyo va primero.
  await sql`
    INSERT INTO crm_oportunidades (titulo, etapa, proximo_paso, proximo_paso_at)
    SELECT ${`Sin dueño ${s}`}, 'nuevo', 'Llamar', NOW() - (g || ' days')::interval FROM generate_series(1, 110) g`;
  const vh = await ventasHoy(vend, { mias: true, ahora, finDelDia: fin });
  const vIds = vh.vencen_hoy.map((o) => o.id);
  assert.ok(vIds.includes(suya.id));
  assert.ok(!vIds.includes(ajena.id), "la del otro no");
  assert.ok(!vIds.includes(vencidaMia.id), "lo vencido va en «Próximo paso vencido», no en «vence hoy»");
  assert.ok((await ventasHoy(vend, { mias: false, ahora, finDelDia: fin })).vencen_hoy.some((o) => o.id === ajena.id));

  // «Mi día» también filtra lo vencido.
  const h = await hoy(vend, { mias: true, ahora });
  assert.ok(!h.oportunidades_vencidas!.some((o) => o.id === vencida.id), "lo vencido del otro no sale en Mi día");
  assert.ok(h.oportunidades_vencidas!.some((o) => o.id === vencidaMia.id), "lo vencido suyo sí");
  // (La base de pruebas acumula vencidas de corridas anteriores: basta con que aparezca lo de otro vendedor.)
  assert.ok((await hoy(vend, { mias: false, ahora })).oportunidades_vencidas!.some((o) => o.responsable_id !== null && o.responsable_id !== vend.usuario.id), "el equipo ve lo vencido de otros");
  assert.ok(h.ventas, "el vendedor ve el bloque de ventas");

  // Contactos sin oportunidad: la nueva sí; con baja comercial no.
  const sola = await persona(dueno);
  const conBaja = await persona(dueno);
  await sql`UPDATE crm_personas SET baja_comercial_at = NOW() WHERE id = ${conBaja.id}`;
  const sinOp = (await ventasHoy(vend, { mias: true, ahora, finDelDia: fin })).sin_oportunidad;
  assert.ok(sinOp.primeras.some((x) => x.persona_id === sola.id));
  assert.ok(!sinOp.primeras.some((x) => x.persona_id === conBaja.id));
  assert.ok(!sinOp.primeras.some((x) => x.persona_id === a.id), "quien ya tiene oportunidad no");

  // Su semana: lo que hizo él.
  await moverEtapa(vend, opA.id, { a: "llamada1_hecha" });
  await moverEtapa(vend, suya.id, { a: "propuesta" });
  const sem = await semanaVendedor({ yo: vend.usuario.id, mias: true, ahora });
  assert.equal(sem.contactados, 2, "A y D (el correo que no salió no cuenta)");
  assert.equal(sem.respondieron, 4, "A, D y E (a quienes escribió) y K (es suya); ni B ni G");
  assert.equal(sem.reuniones, 1);
  assert.equal(sem.propuestas, 1);
  assert.equal(sem.ganados, 0);
  assert.equal((await semanaVendedor({ yo: otro.usuario.id, mias: true, ahora })).contactados, 0);
});
