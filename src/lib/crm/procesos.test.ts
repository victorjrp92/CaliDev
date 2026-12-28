import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { asegurarEsquema } from "./esquema";
import { mapaProcesos, tableroProceso } from "./mapa";
import { crearOportunidad } from "./oportunidades";
import { avanceDe, PROCESOS, procesoDe } from "./procesos";
import { AREAS, cerrarTarea, crearTarea, editarTarea, moverTarea, tareasDeTableros } from "./tareas";
import { crearUsuario } from "./usuarios";

/**
 * Tableros por proceso y mapa.
 *   DB_MAX_CONEXIONES=1 SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/procesos.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const humano = async (n: string): Promise<Actor> => {
  const { usuario } = await crearUsuario(null, { nombre: n, correo: `${n}+${s}@prueba.dev`, tipo: "humano", rol: "socia" });
  return { usuario, origen: "ui", alcances: null, claveId: null };
};
const codigo = (c: string) => (e: unknown) => (e as { codigo?: string }).codigo === c;

test("cada proceso es un área válida, con etapas propias y sin repetir", () => {
  for (const p of PROCESOS) {
    assert.ok((AREAS as readonly string[]).includes(p.clave));
    assert.equal(new Set(p.etapas.map((e) => e.clave)).size, p.etapas.length);
  }
});

test("una tarea recorre su proceso: la etapa final la cierra y sacarla la reabre", async () => {
  await asegurarEsquema();
  const yo = await humano("mueve");
  const t = await crearTarea(yo, { titulo: "Reel", area: "marketing" });
  assert.equal(t.etapa, "idea");
  assert.equal((await moverTarea(yo, t.id, "guion")).etapa, "guion");
  await assert.rejects(moverTarea(yo, t.id, "pruebas"), codigo("campo_invalido"), "una etapa de Desarrollo no vale en Marketing");

  const fin = await moverTarea(yo, t.id, "publicado");
  assert.equal(fin.estado, "hecha");
  assert.ok(fin.cerrada_at);
  const otra = await moverTarea(yo, t.id, "edicion");
  assert.equal(otra.estado, "abierta");
  assert.equal(otra.cerrada_at, null);

  const hoy = await cerrarTarea(yo, t.id); // «Hecha» desde Hoy
  assert.equal(hoy.etapa, "publicado");
  const log = await sql<{ accion: string }>`SELECT accion FROM crm_auditoria WHERE entidad = 'tarea' AND entidad_id = ${String(t.id)} ORDER BY id`;
  assert.deepEqual(log.rows.map((x) => x.accion), ["crear", "mover", "mover", "mover", "cerrar"]);
});

test("lo cancelado no se mueve ni sale en el tablero; un área sin tablero no tiene etapas", async () => {
  const yo = await humano("cancela");
  const t = await crearTarea(yo, { titulo: "Descartada", area: "desarrollo", etapa: "analisis" });
  const c = await cerrarTarea(yo, t.id, "cancelada");
  assert.equal(c.etapa, "analisis");
  await assert.rejects(moverTarea(yo, t.id, "pruebas"), codigo("regla_tarea"));
  assert.ok(!(await tareasDeTableros({ area: "desarrollo", diasTerminado: 30 })).some((x) => x.id === t.id));

  const v = await crearTarea(yo, { titulo: "Suelta", area: "ventas" });
  assert.equal(v.etapa, null);
  await assert.rejects(moverTarea(yo, v.id, "idea"), codigo("regla_tarea"));
  await assert.rejects(crearTarea(yo, { titulo: "x", area: "ventas", etapa: "idea" }), codigo("campo_invalido"));
  await assert.rejects(crearTarea(yo, { titulo: "x", area: "marketing", etapa: "publicado" }), codigo("campo_invalido"));
});

test("editar cambia solo lo que viene", async () => {
  const yo = await humano("edita");
  const t = await crearTarea(yo, { titulo: "Pagar", detalle: "IVA", area: "administracion", asignadaA: yo.usuario.id, venceAt: "2027-01-10" });
  const e = await editarTarea(yo, t.id, { titulo: "Pagar impuestos" });
  assert.deepEqual([e.titulo, e.detalle, e.asignada_a, new Date(e.vence_at!).toISOString()], ["Pagar impuestos", "IVA", yo.usuario.id, "2027-01-10T23:00:00.000Z"]);
  const b = await editarTarea(yo, t.id, { detalle: null, asignadaA: null, venceAt: null });
  assert.deepEqual([b.detalle, b.asignada_a, b.vence_at], [null, null, null]);
  await assert.rejects(editarTarea(yo, t.id, { asignadaA: 99999999 }), codigo("campo_invalido"));
});

test("el mapa cuenta por etapa, marca lo atrasado y separa lo mío", async () => {
  const yo = await humano("mapa");
  const otra = await humano("otra");
  const mio = { area: "desarrollo", asignadaA: yo.usuario.id };
  await crearTarea(yo, { titulo: "En lista", ...mio });
  const lenta = await crearTarea(yo, { titulo: "Lenta", ...mio, etapa: "pruebas" });
  await sql`UPDATE crm_tareas SET etapa_at = NOW() - interval '4 days', created_at = NOW() - interval '9 days' WHERE id = ${lenta.id}`;
  const vencida = await crearTarea(yo, { titulo: "Vencida", ...mio, venceAt: "2026-01-01" });
  const lista = await crearTarea(yo, { titulo: "Lista", ...mio });
  await moverTarea(yo, lista.id, "produccion");
  const vieja = await crearTarea(yo, { titulo: "Vieja", ...mio });
  await moverTarea(yo, vieja.id, "produccion");
  await sql`UPDATE crm_tareas SET cerrada_at = NOW() - interval '31 days' WHERE id = ${vieja.id}`;
  await crearTarea(yo, { titulo: "Ajena", area: "desarrollo", asignadaA: otra.usuario.id });
  await crearOportunidad(yo, { titulo: "Op", proximoPaso: "Llamar", proximoPasoAt: "2027-01-10" });

  const m = await mapaProcesos(yo, { soloDe: yo.usuario.id });
  assert.deepEqual(m.map((f) => f.clave), ["marketing", "ventas", "desarrollo", "clientes", "administracion"]);
  const d = m.find((f) => f.clave === "desarrollo")!;
  assert.deepEqual([d.abiertas, d.atrasadas, d.terminadas], [3, 2, 1]);
  assert.deepEqual(d.conteo, { llevamos: 3, avanzaron: 1, nuevas: 2, quietas: 0, terminadas: 1 });
  assert.deepEqual(d.etapas.map((e) => e.n), [2, 0, 0, 1, 1]);
  assert.deepEqual(d.enMarcha.map((t) => t.id).sort(), [lenta.id, vencida.id].sort(), "lo que espera en Pendiente no está en marcha, salvo que venza");
  const todas = (await mapaProcesos(yo)).find((f) => f.clave === "desarrollo")!;
  assert.ok(todas.abiertas > d.abiertas, "sin filtro entra lo de los demás");

  const soloVentas: Actor = { ...yo, alcances: ["ventas:leer"] };
  assert.deepEqual((await mapaProcesos(soloVentas)).map((f) => f.clave), ["ventas"], "cada quien ve los procesos que su clave permite");

  const cols = tableroProceso(procesoDe("desarrollo")!, await tareasDeTableros({ area: "desarrollo", asignadaA: yo.usuario.id, diasTerminado: 30 }));
  assert.equal(cols[0].tarjetas[0].id, vencida.id, "lo vencido va arriba");
});

test("avance: se movió, es nueva o lleva 7 días quieta", () => {
  const ahora = new Date("2026-12-28T12:00:00Z");
  const hace = (d: number) => new Date(ahora.getTime() - d * 864e5).toISOString();
  assert.equal(avanceDe(hace(2), null, ahora), "nueva");
  assert.equal(avanceDe(hace(30), hace(6.9), ahora), "avanzo");
  assert.equal(avanceDe(hace(30), hace(7), ahora), "quieta");
  assert.equal(avanceDe(hace(7), null, ahora), "quieta", "nunca se movió");
});
