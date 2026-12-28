import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { asegurarEsquema } from "./esquema";
import { archivarMeta, copiarMetas, crearMeta, crearPlan, editarMeta, mesActual, metasDe, metasDelMes, pasarPendientes, recordarMetas, repetirMeta } from "./metas";
import { mesMas, planDe, ritmo } from "./metas-reglas";
import { cierreReciente, reporteCsv, reporteMetas } from "./metas-reporte";
import { cerrarTarea, crearTarea, editarTarea, moverTarea, posponerAviso, tareaPorId, tareasQuietas } from "./tareas";
import { crearUsuario } from "./usuarios";

/**
 * Metas del mes: ritmo, plan, medición y recordatorios.
 *   DB_MAX_CONEXIONES=1 SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/metas.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
let n = 0;
const humano = async (): Promise<Actor> => {
  await asegurarEsquema();
  const { usuario } = await crearUsuario(null, { nombre: "Karen", correo: `metas${n++}+${s}@prueba.dev`, tipo: "humano", rol: "socia" });
  return { usuario, origen: "ui", alcances: null, claveId: null };
};
const mal = (campo: string) => (e: unknown) => (e as { campo?: string }).campo === campo;
const cierres = { mes: "2027-01", medida: "cierres", unidad: null, objetivo: 5 };
const recordatorios = async (meta: number) => (await sql<{ id: number; titulo: string; estado: string }>`SELECT id, titulo, estado FROM crm_tareas WHERE meta_id = ${meta} AND recordatorio ORDER BY id`).rows;

test("ritmo: antes, durante y después del mes", () => {
  assert.deepEqual(ritmo(cierres, 0, "2026-12-28"), { estado: "por_empezar", faltan: 5, indicacion: "Empieza en 4 días. Vas a necesitar 1 cada 6 días." });
  assert.equal(ritmo(cierres, 0, "2027-01-01").estado, "al_dia", "el primer día nadie va tarde");
  const medio = ritmo(cierres, 2, "2027-01-20"); // quedan 12 días contando hoy; ya tocaban 3
  assert.deepEqual(medio, { estado: "atrasada", faltan: 3, indicacion: "Faltan 3 cierres en 12 días: 1 cada 4 días." });
  assert.equal(ritmo(cierres, 3, "2027-01-20").estado, "al_dia");
  assert.equal(ritmo(cierres, 4, "2027-01-31").indicacion, "Falta 1 cierre en 1 día: 1 por día.");
  assert.equal(ritmo(cierres, 2, "2027-01-28").indicacion, "Faltan 3 cierres en 4 días: 1 por día.");
  assert.equal(ritmo(cierres, 6, "2027-01-20").estado, "cumplida");
  assert.equal(ritmo(cierres, 4, "2027-02-01").estado, "no_cumplida");
  assert.match(ritmo({ ...cierres, medida: "cobrado", objetivo: 20e6 }, 6e6, "2027-01-18").indicacion, /7\.000\.000 por semana/);
  const riesgo = { ...cierres, medida: "en_riesgo", objetivo: 0 };
  assert.equal(ritmo(riesgo, 0, "2027-01-20").estado, "al_dia", "no pasarse no se cumple hasta cerrar el mes");
  assert.equal(ritmo(riesgo, 2, "2027-01-20").estado, "atrasada");
  assert.equal(ritmo(riesgo, 0, "2027-02-01").estado, "cumplida");
  assert.match(ritmo(riesgo, null, "2027-02-01").indicacion, /No quedó registrado/);
});

test("plan: completa las piezas que faltan, dentro del mes y sin repetir pasos", () => {
  const piezas = { mes: "2027-01", medida: "piezas", unidad: null, objetivo: 12 };
  const p = planDe(piezas, 0, [], "2026-12-28");
  assert.equal(p.length, 12);
  assert.ok(p.every((x) => x.vence >= "2027-01-01" && x.vence <= "2027-01-31"));
  assert.equal(p[11].vence, "2027-01-31");
  assert.equal(planDe(piezas, 5, [{ titulo: "Reel", estado: "abierta" }, { titulo: "Ya contada", estado: "hecha" }], "2027-01-30").length, 6);
  assert.ok(planDe(piezas, 0, [], "2027-01-31").every((x) => x.vence === "2027-01-31"));
  const v = planDe(cierres, 0, [], "2027-01-05");
  assert.equal(planDe(cierres, 0, [{ titulo: v[0].titulo, estado: "hecha" }], "2027-01-05").length, v.length - 1);
  assert.deepEqual(planDe(cierres, 5, [], "2027-01-05"), []);
  assert.deepEqual(planDe(cierres, 0, [], "2027-02-01"), []);
});

test("una meta se crea, se mide sola, se edita y se quita", async () => {
  const yo = await humano();
  const mes = mesActual();
  await assert.rejects(crearMeta(yo, { mes, proceso: "ventas", nombre: "x", medida: "piezas", objetivo: 2 }), mal("medida"));
  await assert.rejects(crearMeta(yo, { mes, proceso: "ventas", nombre: "x", medida: "cierres", objetivo: 0 }), mal("objetivo"));
  await assert.rejects(crearMeta(yo, { mes: mesMas(mes, -1), proceso: "ventas", nombre: "x", medida: "cierres", objetivo: 1 }), mal("mes"));

  const m = await crearMeta(yo, { mes, proceso: "marketing", nombre: "Piezas", medida: "piezas", objetivo: 3, responsableId: yo.usuario.id });
  const otra = await crearMeta(yo, { mes, proceso: "marketing", nombre: "Seguidores", medida: "manual", unidad: "seguidores", objetivo: 500 });
  const leer = async (id: number) => (await metasDelMes(yo, mes)).find((x) => x.id === id)!;
  const base = (await leer(m.id)).actual!;
  const t = await crearTarea(yo, { titulo: "Reel", area: "marketing", metaId: m.id });
  assert.equal(t.meta, "Piezas");
  await cerrarTarea(yo, t.id);
  await cerrarTarea(yo, (await crearTarea(yo, { titulo: "Suelta", area: "marketing" })).id);
  await cerrarTarea(yo, (await crearTarea(yo, { titulo: "Paso de seguidores", area: "marketing", metaId: otra.id })).id);
  assert.equal((await leer(m.id)).actual, base + 2, "la que empuja otra meta del mismo proceso no es una pieza");

  await assert.rejects(editarMeta(yo, m.id, { actual: 9 }), mal("actual"));
  assert.equal((await editarMeta(yo, otra.id, { actual: 120, objetivo: 600 })).actual, 120);
  const abierta = await crearTarea(yo, { titulo: "Abierta", area: "marketing", metaId: otra.id });
  await archivarMeta(yo, otra.id);
  assert.equal((await tareaPorId(abierta.id))!.meta_id, null);
  await assert.rejects(editarTarea(yo, abierta.id, { metaId: otra.id }), mal("meta_id"));
  assert.equal((await editarTarea(yo, abierta.id, { metaId: m.id })).meta_id, m.id);

  const soloTareas: Actor = { ...yo, alcances: ["tareas:leer"] };
  await crearMeta(yo, { mes, proceso: "ventas", nombre: "Plata", medida: "cobrado", objetivo: 1000 });
  assert.ok(!(await metasDelMes(soloTareas, mes)).some((x) => x.medida === "cobrado"), "sin finanzas:leer no se ve lo cobrado");
});

test("recordatorios: uno por meta, con su cadencia, y se retiran solos", async () => {
  const yo = await humano();
  const mes = mesMas(mesActual(), 2); // un mes sin nada de las otras pruebas
  const en = (dia: string) => new Date(`${mes}-${dia}T15:00:00Z`);
  const m = await crearMeta(yo, { mes, proceso: "ventas", nombre: "Cinco", medida: "cierres", objetivo: 5, recordarCada: 3 });
  const nunca = await crearMeta(yo, { mes, proceso: "ventas", nombre: "Callada", medida: "propuestas", objetivo: 5, recordarCada: 0 });
  await recordarMetas(yo, en("10"));
  await recordarMetas(yo, en("10"));
  let r = await recordatorios(m.id);
  assert.equal(r.length, 1);
  assert.match(r[0].titulo, /Cinco\. Faltan 5 cierres en \d+ días/);
  await recordarMetas(yo, en("11"));
  assert.notEqual((await recordatorios(m.id))[0].titulo, r[0].titulo, "el abierto se pone al día");
  await cerrarTarea(yo, r[0].id);
  await recordarMetas(yo, en("12"));
  assert.equal((await recordatorios(m.id)).length, 1, "aún no pasan 3 días");
  await recordarMetas(yo, en("13"));
  r = await recordatorios(m.id);
  assert.deepEqual(r.map((x) => x.estado), ["hecha", "abierta"]);
  assert.equal((await recordatorios(nunca.id)).length, 0);
  assert.equal((await metasDelMes(yo, mes)).find((x) => x.id === m.id)!.tareas.length, 0, "un recordatorio no cuenta como tarea de la meta");
  await recordarMetas(yo, new Date(`${mesMas(mes, 1)}-02T15:00:00Z`));
  assert.equal((await recordatorios(m.id))[1].estado, "cancelada", "el mes pasó");
});

test("antes del mes recuerda armar el plan; armarlo lo retira; al cerrar, lo pendiente pasa", async () => {
  const yo = await humano();
  const mes = mesMas(mesActual(), 5);
  const metas = await copiarMetas(yo, { mes, desde: "ejemplo" });
  assert.equal((await copiarMetas(yo, { mes, desde: "ejemplo" })).length, metas.length);
  assert.equal((await metasDe([mes])).length, metas.length, "repetirlo no duplica");
  const v = metas.find((m) => m.medida === "cierres")!;
  const vispera = new Date(Date.parse(`${mes}-01T15:00:00Z`) - 2 * 864e5);
  await recordarMetas(yo, vispera);
  assert.match((await recordatorios(v.id))[0].titulo, /Deja listo el plan/);
  const plan = (await metasDelMes(yo, mes, vispera)).find((m) => m.id === v.id)!.plan;
  await assert.rejects(crearPlan(yo, v.id, [{ titulo: "x", vence: "mañana" }]), mal("pasos"));
  const tareas = await crearPlan(yo, v.id, plan);
  assert.ok(tareas.every((t) => t.meta_id === v.id && t.area === "ventas" && t.asignada_a === yo.usuario.id));
  await recordarMetas(yo, vispera);
  assert.equal((await recordatorios(v.id))[0].estado, "cancelada");

  await cerrarTarea(yo, tareas[0].id);
  const r = await pasarPendientes(yo, v.id);
  assert.deepEqual([r.meta.mes, r.tareas], [mesMas(mes, 1), tareas.length - 1]);
  assert.equal((await tareaPorId(tareas[0].id))!.meta_id, v.id, "lo hecho se queda en su mes");
});

test("reporte: qué se cumplió, qué faltó y qué se había planeado", async () => {
  const yo = await humano();
  const mes = mesMas(mesActual(), 8);
  const despues = new Date(`${mesMas(mes, 1)}-03T15:00:00Z`);
  const si = await crearMeta(yo, { mes, proceso: "marketing", nombre: "Seguidores", medida: "manual", unidad: "seguidores", objetivo: 100, actual: 130 });
  const no = await crearMeta(yo, { mes, proceso: "ventas", nombre: "=Cierres; ya", medida: "cierres", objetivo: 4 });
  const hecha = await crearTarea(yo, { titulo: "Hecha", area: "desarrollo", metaId: no.id });
  await cerrarTarea(yo, hecha.id);
  const pasa = await crearTarea(yo, { titulo: "Pasa", area: "desarrollo", metaId: no.id });
  await pasarPendientes(yo, no.id);
  await crearTarea(yo, { titulo: "Queda", area: "desarrollo", metaId: no.id });
  const fuera = await crearMeta(yo, { mes, proceso: "ventas", nombre: "Quitada", medida: "propuestas", objetivo: 2 });
  await archivarMeta(yo, fuera.id);
  await sql`UPDATE crm_metas SET archivada_at = ${`${mes}-15T12:00:00Z`} WHERE id = ${fuera.id}`;
  await sql`UPDATE crm_metas SET planeado = 5 WHERE id = ${no.id}`; // como si se hubiera bajado con el mes en marcha

  const r = await reporteMetas(yo, mes, mes, despues);
  assert.deepEqual(r.total, { cerradas: 2, cumplidas: 1, porcentaje: 50 });
  const [a, b] = [si.id, no.id].map((id) => r.meses[0].metas.find((m) => m.id === id)!);
  assert.deepEqual([a.estado, a.cumplimiento, a.falta], ["cumplida", 130, null]);
  assert.deepEqual([b.estado, b.cumplimiento, b.falta, b.planeado, b.objetivo], ["no_cumplida", 0, "4 cierres", 5, 4]);
  assert.deepEqual([b.tareas_hechas, b.tareas_total, b.pendientes.map((t) => t.titulo), b.pasadas], [1, 3, ["Queda"], ["Pasa"]]);
  assert.ok((await tareaPorId(pasa.id))!.meta_id !== no.id);
  assert.deepEqual(r.meses[0].quitadas, ["Quitada"]);
  const { csv } = reporteCsv(r);
  assert.match(csv, /"'=Cierres; ya"/, "no se ejecuta como fórmula y el ; no parte la fila");
  assert.deepEqual([(await reporteMetas(yo, mes, mes)).total.porcentaje], [null], "un mes sin cerrar no cuenta como incumplido");
  await assert.rejects(reporteMetas(yo, mes, mesMas(mes, 12)), mal("hasta"));

  const c = (await cierreReciente(yo, despues))!;
  assert.deepEqual([c.metas, c.cumplidas, c.pendientes], [2, 1, 1]);
  assert.equal(await cierreReciente(yo, new Date(`${mesMas(mes, 1)}-08T15:00:00Z`)), null);
});

test("lo planeado se fija al empezar el mes, y una meta se repite sin duplicar", async () => {
  const yo = await humano();
  const futura = await crearMeta(yo, { mes: mesMas(mesActual(), 11), proceso: "ventas", nombre: "Futura", medida: "propuestas", objetivo: 5 });
  assert.equal((await editarMeta(yo, futura.id, { objetivo: 8 })).planeado, 8);
  const ya = await crearMeta(yo, { mes: mesActual(), proceso: "ventas", nombre: "En marcha", medida: "propuestas", objetivo: 5 });
  const e = await editarMeta(yo, ya.id, { objetivo: 3 });
  assert.deepEqual([e.objetivo, e.planeado], [3, 5]);
  const r = await repetirMeta(yo, futura.id, 2);
  assert.deepEqual(r.map((m) => [m.mes, m.objetivo]), [[mesMas(futura.mes, 1), 8], [mesMas(futura.mes, 2), 8]]);
  assert.deepEqual((await repetirMeta(yo, futura.id, 2)).map((m) => m.id), r.map((m) => m.id));
});

test("avisa de lo que nadie mueve, no de lo que espera su fecha", async () => {
  const yo = await humano();
  const crear = async (titulo: string, d: { etapa?: string; venceAt?: string }) => {
    const t = await crearTarea(yo, { titulo, area: "desarrollo", ...d });
    await sql`UPDATE crm_tareas SET created_at = NOW() - interval '8 days' WHERE id = ${t.id}`;
    return t.id;
  };
  const quieta = await crear("Quieta", { etapa: "analisis", venceAt: "2099-01-01" });
  const espera = await crear("Espera", { venceAt: "2099-01-01" });
  const sinFecha = await crear("Sin fecha", {});
  const movida = await crear("Movida", {});
  await moverTarea(yo, movida, "analisis");
  const ids = async (ahora?: Date) => (await tareasQuietas(ahora)).map((t) => t.id).filter((id) => [quieta, espera, sinFecha, movida].includes(id)).sort((a, b) => a - b);
  assert.deepEqual(await ids(), [quieta, sinFecha]);
  await posponerAviso(yo, quieta);
  assert.deepEqual(await ids(), [sinFecha]);
  assert.ok((await ids(new Date(Date.now() + 3.1 * 864e5))).includes(quieta), "el aviso vuelve");
});
