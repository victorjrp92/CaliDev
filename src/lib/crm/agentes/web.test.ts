import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "../actor";
import { semanaColombia } from "../agenda";
import { decidir } from "../aprobaciones";
import { asegurarEsquema } from "../esquema";
import { crearUsuario } from "../usuarios";
import { usarGoogle } from "../web/google";
import { PREGUNTAS, leerRespuesta, usarIA } from "../web/ia";
import { registrarPagina, type Envio } from "../web/registro";
import { usarModelo } from "./modelo";
import { googleDe, iaDe, informeWeb, mejorasDe, ultimoInforme } from "./web";

const DIA = 86_400_000;
const lunesDe = (dia: string) => semanaColombia(new Date(`${dia}T15:00:00Z`)).desde;
const isoDia = (d: Date) => d.toISOString().slice(0, 10);
let ip = 0;
/** Una visita que entra a la portada, pasa por la agenda si toca, y reserva si toca. */
async function visita(cuando: Date, d: { agenda?: boolean; reserva?: boolean; malo?: boolean } = {}) {
  const base = { ip: `10.9.${ip >> 8}.${ip++ & 255}`, navegador: "Mozilla/5.0 (Windows NT 10.0) Chrome/140", idioma: "es", pais: "CO", host: "calidev.dev" };
  const envio = (x: Partial<Envio>): Envio => ({ id: randomUUID(), ruta: "/es", referente: "", busqueda: "", segundos: 20, scroll: 0.5, secciones: { caso: 20 }, ultima: "caso", reservar: null, reserva: false, malos: [], ...x });
  await registrarPagina(envio({ reservar: d.agenda ? "caso" : null, malos: d.malo ? [{ que: "img «Foto del caso»", seccion: "caso", rabia: false }] : [] }), base, cuando);
  if (d.agenda) await registrarPagina(envio({ ruta: "/agendar", secciones: {}, ultima: null, reserva: !!d.reserva }), base, new Date(+cuando + 60_000));
}
const pendientes = async (semana: string) => (await sql<{ id: number; vista_previa: string }>`
  SELECT id, vista_previa FROM crm_aprobaciones WHERE tipo = 'mejora_web' AND payload->>'semana' = ${semana} ORDER BY id`).rows;

let dueno: Actor;
let encargos: string[] = [];
let preguntadas: string[] = [];
before(async () => {
  await asegurarEsquema();
  const { usuario } = await crearUsuario(null, { nombre: "Dueña", correo: `web+${randomUUID()}@prueba.dev`, tipo: "humano", rol: "dueno" });
  dueno = { usuario, origen: "ui", alcances: null, claveId: null };
  usarGoogle(async () => [{ consulta: "software de turnos", pagina: "/es/blog/turnos", clics: 1, impresiones: 60, posicion: 8.4 }]);
  usarIA(async (motor, pregunta) => { preguntadas.push(`${motor}|${pregunta}`); return { aparece: false, citados: ["otra.com"] }; });
  usarModelo(async (prompt) => {
    encargos.push(prompt);
    return { mejoras: [
      { hallazgo: 1, titulo: "Pedir menos datos en la agenda", hacer: "Dejar solo nombre y WhatsApp." },
      { hallazgo: 2, titulo: "Subir ventas un 40 %", hacer: "Cambiar el botón." },
      { hallazgo: 9, titulo: "Sin hallazgo", hacer: "Algo." },
    ] };
  });
});
after(() => { usarGoogle(null); usarIA(null); usarModelo(null); });

test("el informe de los lunes: hallazgos medidos, mejoras a Aprobaciones y una sola vez", async () => {
  const lunes = lunesDe("2032-05-12"), semana = isoDia(lunes);
  const martes = new Date(+lunes - 6 * DIA + 15 * 3600e3);
  for (let i = 0; i < 24; i++) await visita(martes, { malo: i < 4 });
  for (let i = 0; i < 8; i++) await visita(martes, { agenda: true, reserva: i < 2 });
  await visita(new Date(+lunes + 3600e3)); // ya es la semana nueva
  await visita(new Date(+lunes - 8 * DIA)); // la anterior

  const r = await informeWeb(new Date(+lunes + 6 * 3600e3));
  assert.deepEqual(r, { semana, nuevo: true, visitas: 32, propuestas: 1, avisos: [] });
  const informe = (await ultimoInforme())!;
  assert.deepEqual([informe.semana, informe.visitas, informe.antes, informe.alcanza], [semana, 32, 1, true]);
  assert.deepEqual(informe.hallazgos, [
    "8 visitas abrieron la agenda y 2 reservaron.",
    "4 visitas tocaron la imagen «Foto del caso» en la sección «Caso de clienta» de /es y no pasó nada.",
    "En Google, «software de turnos» sale en el puesto 8: la vieron 60 veces y 1 persona entró a /es/blog/turnos.",
  ]);
  assert.equal((await iaDe(semana)).length, PREGUNTAS.length * 2);
  assert.equal((await googleDe(semana)).length, 1);

  // La cifra inventada (40 %) y la que no sale de ningún hallazgo no se proponen.
  const [mejora, ...otras] = await pendientes(semana);
  assert.equal(otras.length, 0);
  assert.match(mejora.vista_previa, /^Pedir menos datos en la agenda\n\nDejar solo nombre y WhatsApp\.\n\nPor qué: 8 visitas/);

  const antes = preguntadas.length;
  assert.deepEqual(await informeWeb(new Date(+lunes + 7 * 3600e3)), { semana, nuevo: false, visitas: 32, propuestas: 0, avisos: [] });
  assert.equal(preguntadas.length, antes);
  assert.equal((await pendientes(semana)).length, 1);

  await decidir(dueno, mejora.id, { decision: "aprobar" });
  const t = await sql<{ titulo: string }>`SELECT titulo FROM crm_tareas WHERE area = 'contenido' AND titulo LIKE 'Página web: Pedir menos datos%'`;
  assert.equal(t.rows[0].titulo, "Página web: Pedir menos datos en la agenda. Dejar solo nombre y WhatsApp.");
});

test("con menos de 30 visitas lo dice, no concluye y no le pregunta al modelo", async () => {
  const lunes = lunesDe("2032-07-14");
  for (let i = 0; i < 29; i++) await visita(new Date(+lunes - DIA), { malo: true });
  encargos = [];
  const r = await informeWeb(lunes);
  const informe = (await ultimoInforme())!;
  assert.deepEqual([r.visitas, r.propuestas, informe.alcanza, informe.hallazgos, encargos.length], [29, 0, false, [], 0]);
});

test("si algo de afuera falla, el informe sale igual y la segunda corrida pide solo lo que faltó", async () => {
  const lunes = lunesDe("2032-09-15"), semana = isoDia(lunes);
  for (let i = 0; i < 30; i++) await visita(new Date(+lunes - 2 * DIA));
  let caido = true;
  usarGoogle(async () => { if (caido) throw new Error("sin conexión"); return []; });
  usarIA(async (motor, pregunta) => { preguntadas.push(pregunta); if (caido && motor === "chatgpt") throw new Error("se cayó"); return { aparece: motor === "google", citados: [] }; });
  usarModelo(async () => { if (caido) throw new Error("saturado"); return { mejoras: [{ hallazgo: 1, titulo: "Botón visible", hacer: "Dejar el botón fijo en el teléfono." }] }; });

  const primera = await informeWeb(lunes);
  assert.deepEqual(primera.avisos, ["Sin posiciones de Google: sin conexión", "Faltaron 8 de 16 respuestas de IA: se cayó", "Sin mejoras propuestas: saturado"]);
  caido = false;
  preguntadas = [];
  const segunda = await informeWeb(new Date(+lunes + 3600e3));
  assert.deepEqual([segunda.nuevo, segunda.propuestas, segunda.avisos, preguntadas.length], [true, 1, [], 8]);
  assert.ok((await ultimoInforme())!.hallazgos.includes("Las IA nos nombraron en 8 de 16 respuestas a preguntas de clientes."));
  assert.equal((await pendientes(semana)).length, 1);
});

test("leer lo que contestan las IA: cuenta el nombre y también la cita", () => {
  assert.deepEqual(leerRespuesta({ items: [{ markdown: "Cali Dev hace software.", references: [{ domain: "www.Otra.com" }] }, { items: [{ references: [{ domain: "otra.com" }, { domain: "mas.co" }] }] }] }),
    { aparece: true, citados: ["otra.com", "mas.co"] });
  assert.equal(leerRespuesta({ markdown: "Usa Siigo.", sources: [{ domain: "calidev.dev" }] }).aparece, true);
  assert.deepEqual(leerRespuesta({ markdown: "Un caliderveloper en Cali, deviene.", sources: [{ domain: "nocalidev.dev" }] }), { aparece: false, citados: ["nocalidev.dev"] });
});

test("una respuesta rara del modelo no propone nada", () => {
  for (const raro of [{}, { mejoras: "x" }, { mejoras: [null, 3, { titulo: "a" }] }]) assert.deepEqual(mejorasDe(raro, ["5 visitas"]), []);
  assert.equal(mejorasDe({ mejoras: [{ hallazgo: 1, titulo: "Con las 5", hacer: "Mostrar 5 fotos" }] }, ["5 visitas"]).length, 1);
});
