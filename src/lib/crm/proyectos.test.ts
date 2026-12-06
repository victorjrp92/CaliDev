import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import { arranquePorId } from "@/lib/arranque/datos";
import type { Actor } from "./actor";
import { asegurarEsquema } from "./esquema";
import { crearOportunidad, moverEtapa } from "./oportunidades";
import { crearPersona } from "./personas";
import { cambiarIncidencia, crearIncidencia, crearProyecto, listarIncidencias, listarProyectos, proyectoPorId } from "./proyectos";
import { crearUsuario } from "./usuarios";

/**
 * Compuerta de la fase 2 (spec §10): ganar una oportunidad crea el proyecto y el arranque.
 *   DB_MAX_CONEXIONES=1 SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/proyectos.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

test("ganar crea el proyecto con su arranque, una sola vez", async () => {
  await asegurarEsquema();
  const { usuario } = await crearUsuario(null, { nombre: "Dueño proy", correo: `dueno-proy+${s}@prueba.dev`, tipo: "humano", rol: "dueno" });
  const dueno: Actor = { usuario, origen: "ui", alcances: null, claveId: null };

  const p = await crearPersona(dueno, { nombre: "Marta Proyecto", correo: `marta+${s}@prueba.dev`, empresa: `Aseo Marta ${s}`, origen: "prueba" });
  const o = await crearOportunidad(dueno, { titulo: `ServiNomic Marta ${s}`, personaId: p.id, empresaId: p.empresa_id, proximoPaso: "Cerrar", proximoPasoAt: "2027-02-01" });

  // Control: abierta, todavía no hay proyecto.
  assert.equal((await listarProyectos(dueno, { estado: "todos", empresaId: p.empresa_id })).length, 0);

  await moverEtapa(dueno, o.id, { a: "ganado" });
  const lista = await listarProyectos(dueno, { estado: "todos", empresaId: p.empresa_id });
  assert.equal(lista.length, 1, "ganar crea un proyecto");
  const pr = lista[0];
  assert.equal(pr.oportunidad_id, o.id);
  assert.equal(pr.estado, "arranque");
  assert.equal(pr.responsable_id, usuario.id, "sin responsable en la oportunidad, queda quien la ganó");
  assert.ok(pr.arranque, "ganar crea el arranque");
  const a = await arranquePorId(pr.arranque!.id);
  assert.equal(a?.plantilla, "servinomic");
  assert.equal(a?.cliente, "Marta Proyecto");
  assert.equal(a?.negocio, `Aseo Marta ${s}`);
  assert.match(pr.arranque!.enlace, /\/arranque\/[a-f0-9]{32}$/);

  // Volver a ganarla no duplica ni el proyecto ni el arranque.
  await moverEtapa(dueno, o.id, { a: "negociacion", proximoPaso: "Revisar", proximoPasoAt: "2027-02-02" });
  await moverEtapa(dueno, o.id, { a: "ganado" });
  const otra = await listarProyectos(dueno, { estado: "todos", empresaId: p.empresa_id });
  assert.equal(otra.length, 1);
  assert.equal(otra[0].arranque?.id, pr.arranque!.id);
  const n = await sql<{ n: number }>`SELECT count(*)::int AS n FROM arranques WHERE negocio = ${`Aseo Marta ${s}`}`;
  assert.equal(n.rows[0].n, 1, "un solo arranque");
});

test("incidencias: se abren, se resuelven y un deploy queda registrado; un agente no escribe", async () => {
  await asegurarEsquema();
  const { usuario } = await crearUsuario(null, { nombre: "Dueño inc", correo: `dueno-inc+${s}@prueba.dev`, tipo: "humano", rol: "dueno" });
  const dueno: Actor = { usuario, origen: "ui", alcances: null, claveId: null };
  const { usuario: bot } = await crearUsuario(null, { nombre: "Bot inc", correo: `bot-inc+${s}@prueba.dev`, tipo: "agente", rol: "agente" });
  const agente: Actor = { usuario: bot, origen: "agente", alcances: ["*"], claveId: null };

  const pr = await crearProyecto(dueno, { nombre: `Manual ${s}`, plantilla: "seirilegal", instanciaUrl: "https://manual.example.com" });
  assert.equal((await arranquePorId(pr.arranque!.id))?.plantilla, "seirilegal");
  await assert.rejects(crearProyecto(agente, { nombre: `Bot ${s}` }), /proyectos:escribir/);
  assert.equal((await proyectoPorId(agente, pr.id)).nombre, `Manual ${s}`, "el agente sí lee");

  const i = await crearIncidencia(dueno, pr.id, { tipo: "incidencia", titulo: "No carga la nómina", severidad: "alta" });
  assert.equal(i.estado, "abierta");
  await assert.rejects(crearIncidencia(agente, pr.id, { titulo: "x" }), /proyectos:escribir/);
  const d = await crearIncidencia(dueno, pr.id, { tipo: "deploy", titulo: "v1.2 en producción" });
  assert.equal(d.estado, "resuelta", "un deploy nace registrado");
  assert.equal((await listarIncidencias(dueno, { proyectoId: pr.id })).length, 1, "abiertas: solo la incidencia");

  await assert.rejects(cambiarIncidencia(dueno, i.id, { estado: "resuelta" }), /resoluci[oó]n/, "resolver pide qué se hizo");
  const r = await cambiarIncidencia(dueno, i.id, { estado: "resuelta", resolucion: "Se reinició el job" });
  assert.equal(r.estado, "resuelta");
  assert.ok(r.resuelta_at);
  assert.equal((await proyectoPorId(dueno, pr.id)).incidencias_abiertas, 0);
});
