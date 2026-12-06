import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { diaColombia } from "./agenda";
import { asegurarEsquema, migrarEtapas } from "./esquema";
import { oportunidadPorId } from "./oportunidades";
import { tienePermiso } from "./permisos";
import { crearPersona } from "./personas";
import { crearProyecto, editarProyecto } from "./proyectos";
import { tableroClientes } from "./tablero";
import { reportarUso } from "./uso";
import { crearUsuario } from "./usuarios";

/**
 * Etapas del 6-dic-2026: la migración de las etapas de antes y el tablero de
 * Clientes según el arranque y el uso reportado.
 *   DB_MAX_CONEXIONES=1 SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/tablero.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const hoy = diaColombia(null).dia;
const haceDias = (n: number) => new Date(Date.parse(`${hoy}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

test("migración: la etapa actual pasa al nombre nuevo, el historial no se toca y es repetible", async () => {
  await asegurarEsquema();
  const { usuario } = await crearUsuario(null, { nombre: "Dueño mig", correo: `dueno-mig+${s}@prueba.dev`, tipo: "humano", rol: "dueno" });
  const yo: Actor = { usuario, origen: "ui", alcances: null, claveId: null };
  const conCorreo = await crearPersona(yo, { nombre: "Con Correo", correo: `mig+${s}@prueba.dev`, origen: "prueba" });
  const soloWa = await crearPersona(yo, { nombre: "Solo WhatsApp", whatsapp: `57300${s.slice(-7)}`, origen: "prueba" });

  const vieja = async (persona: number, etapa: string) => {
    const r = await sql<{ id: number }>`
      INSERT INTO crm_oportunidades (titulo, persona_id, etapa, proximo_paso, proximo_paso_at)
      VALUES (${`Mig ${etapa} ${s}`}, ${persona}, ${etapa}, 'Seguir', NOW()) RETURNING id`;
    await sql`INSERT INTO crm_etapas_historial (oportunidad_id, de, a, at) VALUES (${r.rows[0].id}, NULL, ${etapa}, NOW() - interval '3 days')`;
    return r.rows[0].id;
  };
  const ids = {
    leadConCorreo: await vieja(conCorreo.id, "lead"),
    leadSinCorreo: await vieja(soloWa.id, "lead"),
    calificado: await vieja(soloWa.id, "calificado"),
    agendado: await vieja(conCorreo.id, "diagnostico_agendado"),
    hecho: await vieja(conCorreo.id, "diagnostico_hecho"),
    negociacion: await vieja(conCorreo.id, "negociacion"),
  };

  for (const vuelta of [1, 2]) {
    const movidas = await migrarEtapas();
    if (vuelta === 2) assert.equal(movidas, 0, "la segunda vuelta no encuentra nada");
    const etapa = async (id: number) => (await oportunidadPorId(id))!.etapa;
    assert.equal(await etapa(ids.leadConCorreo), "con_correo", `vuelta ${vuelta}`);
    assert.equal(await etapa(ids.leadSinCorreo), "nuevo");
    assert.equal(await etapa(ids.calificado), "con_correo");
    assert.equal(await etapa(ids.agendado), "llamada1_agendada");
    assert.equal(await etapa(ids.hecho), "llamada1_hecha");
    assert.equal(await etapa(ids.negociacion), "propuesta");
  }
  const h = await sql<{ a: string }>`SELECT a FROM crm_etapas_historial WHERE oportunidad_id = ${ids.hecho}`;
  assert.deepEqual(h.rows.map((x) => x.a), ["diagnostico_hecho"], "el historial guarda lo que pasó");
  const o = (await oportunidadPorId(ids.hecho))!;
  assert.ok(o.etapa_desde && Date.now() - new Date(o.etapa_desde).getTime() > 2.9 * 864e5, "los días en la etapa cuentan desde que entró, no desde la migración");
  assert.equal(o.correo, `mig+${s}@prueba.dev`);
});

test("clientes: sin arrancar, activo sin medir, sin uso, activo y en riesgo según el uso reportado", async () => {
  await asegurarEsquema();
  const { usuario } = await crearUsuario(null, { nombre: "Dueño uso", correo: `dueno-uso+${s}@prueba.dev`, tipo: "humano", rol: "dueno" });
  const yo: Actor = { usuario, origen: "ui", alcances: null, claveId: null };
  const { usuario: bot } = await crearUsuario(null, { nombre: "Instalación", correo: `inst+${s}@prueba.dev`, tipo: "agente", rol: "agente" });
  const instalacion: Actor = { usuario: bot, origen: "agente", alcances: ["uso:reportar"], claveId: null };
  assert.equal(tienePermiso(bot, ["uso:reportar"], "ventas:leer"), false, "la clave de la instalación solo reporta uso");

  const etapaDe = async (id: number) => {
    const cols = await tableroClientes(yo);
    const col = cols.find((c) => c.tarjetas.some((t) => t.id === id));
    return { etapa: col?.clave ?? null, t: col?.tarjetas.find((t) => t.id === id) };
  };

  const a = await crearProyecto(yo, { nombre: `Uso A ${s}`, plantilla: "servinomic" });
  assert.equal((await etapaDe(a.id)).etapa, "sin_arrancar");
  assert.ok((await etapaDe(a.id)).t?.etiquetas.some((e) => e.texto.startsWith("Arranque ")), "muestra el avance del formulario");

  const antes = a.estado_at;
  await editarProyecto(yo, a.id, { estado: "activo" });
  const activo = await etapaDe(a.id);
  assert.equal(activo.etapa, "activo", "sin reportes no se le acusa de no usarla");
  assert.ok(activo.t?.etiquetas.some((e) => e.texto === "Uso sin medir"));
  const r = await sql<{ estado_at: string }>`SELECT estado_at FROM crm_proyectos WHERE id = ${a.id}`;
  assert.notEqual(new Date(r.rows[0].estado_at).getTime(), new Date(antes!).getTime(), "cambiar de estado mueve estado_at");

  await reportarUso(instalacion, a.id, { dia: hoy, sesiones: 0, usuarios: 0 });
  assert.equal((await etapaDe(a.id)).etapa, "sin_uso");
  await assert.rejects(reportarUso(instalacion, a.id, { dia: haceDias(-2), sesiones: 1 }), /futuro/);
  await assert.rejects(reportarUso(instalacion, a.id, { dia: hoy, sesiones: -1 }), /sesiones/);
  await assert.rejects(reportarUso(instalacion, a.id, { dia: "ayer", sesiones: 1 }), /AAAA-MM-DD/);
  await assert.rejects(reportarUso(instalacion, 999999, { dia: hoy, sesiones: 1 }), /No hay proyecto/);

  await reportarUso(instalacion, a.id, { dia: haceDias(1), sesiones: 5 });
  const usando = await etapaDe(a.id);
  assert.equal(usando.etapa, "activo");
  assert.deepEqual(usando.t?.uso7?.slice(-2), [5, 0], "el día de hoy va al final");
  await reportarUso(instalacion, a.id, { dia: haceDias(1), sesiones: 7 });
  assert.deepEqual((await etapaDe(a.id)).t?.uso7?.slice(-2), [7, 0], "repetir el día lo corrige");

  const b = await crearProyecto(yo, { nombre: `Uso B ${s}`, plantilla: "servinomic" });
  await editarProyecto(yo, b.id, { estado: "activo" });
  await reportarUso(instalacion, b.id, { dia: haceDias(10), sesiones: 3 });
  await reportarUso(instalacion, b.id, { dia: hoy, sesiones: 0 });
  const riesgo = await etapaDe(b.id);
  assert.equal(riesgo.etapa, "en_riesgo");
  assert.ok(riesgo.t!.dias >= 9 && riesgo.t!.dias <= 10, `cuenta desde el último día de uso (${riesgo.t!.dias})`);
  assert.equal(riesgo.t!.frio, "vencido");
});
