import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";
import { sql } from "@/lib/db";
import { asegurarEsquema } from "../esquema";
import { cifrasEntre, resumir, type Pagina } from "./cifras";
import { leerEnvio, registrarPagina, type Cabeceras, type Envio } from "./registro";

const ANA = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1";
const cab = (ip: string, mas: Partial<Cabeceras> = {}): Cabeceras => ({ ip, navegador: ANA, idioma: "es-CO,es;q=0.9", pais: "CO", host: "calidev.dev", ...mas });
const envio = (mas: Partial<Envio> = {}): Envio => ({
  id: randomUUID(), ruta: "/es", referente: "", busqueda: "", segundos: 0, scroll: 0, secciones: {}, ultima: null, reservar: null, reserva: false, malos: [], ...mas,
});
const de = async (id: string) => (await sql<Pagina & { scroll: number }>`SELECT * FROM crm_web_paginas WHERE id = ${id}`).rows[0];
const DIA = new Date("2031-03-04T15:00:00Z");
const mas = (min: number) => new Date(DIA.getTime() + min * 60_000);

before(async () => { await asegurarEsquema(); });

test("lo que no tiene forma de medición se descarta y lo exagerado se recorta", () => {
  const id = randomUUID();
  for (const malo of [null, "x", {}, { id, ruta: "https://otra.com" }, { id: "1", ruta: "/es" }, { id, ruta: "/crm/ventas" }, { id, ruta: "/es?correo=a@b.co" }]) {
    assert.equal(leerEnvio(malo), null, JSON.stringify(malo));
  }
  const e = leerEnvio({ id, ruta: "/es/", segundos: 9e9, scroll: 7, reserva: "si", secciones: { inicio: 4.4, "<b>": 3, caso: "x" }, ultima: "a b", malos: [{ que: "p".repeat(200), rabia: 1 }, {}] })!;
  assert.deepEqual([e.ruta, e.segundos, e.scroll, e.reserva, e.ultima], ["/es", 14_400, 1, false, null]);
  assert.deepEqual(e.secciones, { inicio: 4, caso: 0 });
  assert.deepEqual(e.malos, [{ que: "p".repeat(80), seccion: null, rabia: false }]);
});

test("un robot no cuenta y una persona sí, sin guardar su IP", async () => {
  const robot = envio(), persona = envio();
  assert.equal(await registrarPagina(robot, cab("10.0.0.1", { navegador: "Mozilla/5.0 (compatible; Googlebot/2.1)" }), DIA), false);
  assert.equal(await registrarPagina(persona, cab("10.0.0.1"), DIA), true);
  assert.equal(await de(robot.id), undefined);
  const p = await de(persona.id);
  assert.deepEqual([p.idioma, p.dispositivo, p.pais, p.fuente], ["es", "movil", "CO", "directo"]);
  assert.ok(!JSON.stringify(p).includes("10.0.0.1"));
});

test("los envíos llegan en cualquier orden y nada se pierde ni se cuenta dos veces", async () => {
  const id = randomUUID();
  await registrarPagina(envio({ id, busqueda: "?utm_source=instagram&utm_medium=dm" }), cab("10.0.0.2"), DIA);
  await registrarPagina(envio({ id, segundos: 40, scroll: 0.8, secciones: { inicio: 10, caso: 30 }, ultima: "caso", reservar: "caso" }), cab("10.0.0.2"), mas(1));
  await registrarPagina(envio({ id, segundos: 10, scroll: 0.2, secciones: { inicio: 10 }, ultima: "inicio" }), cab("10.0.0.2"), mas(2));
  const p = await de(id);
  assert.deepEqual([p.segundos, Math.round(p.scroll * 10), p.ultima, p.reservar, p.fuente], [40, 8, "caso", "caso", "red"]);
  assert.deepEqual(p.secciones, { inicio: 10, caso: 30 });
});

test("la misma persona es una visita ese día, otra al día siguiente, y la clave de ayer desaparece", async () => {
  const [a, b, c, otra] = [envio(), envio({ ruta: "/agendar", referente: "https://calidev.dev/es" }), envio(), envio()];
  await registrarPagina(a, cab("10.0.0.3"), DIA);
  await registrarPagina(b, cab("10.0.0.3"), mas(5));
  await registrarPagina(otra, cab("10.0.0.4"), mas(6));
  await registrarPagina(c, cab("10.0.0.3"), mas(24 * 60));
  const [va, vb, vc, vo] = await Promise.all([a, b, c, otra].map(async (x) => (await de(x.id)).visita));
  assert.equal(va, vb);
  assert.notEqual(va, vo);
  assert.notEqual(va, vc);
  const sales = await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM crm_web_sal WHERE dia < '2031-03-05'`;
  assert.equal(sales.rows[0].n, 0);
});

test("nadie llena la tabla: una visita tiene tope de páginas", async () => {
  const quien = cab("10.0.0.5");
  for (let i = 0; i < 100; i++) assert.equal(await registrarPagina(envio(), quien, DIA), true);
  assert.equal(await registrarPagina(envio(), quien, DIA), false);
});

const pag = (visita: string, min: number, o: Partial<Pagina> = {}): Pagina => ({
  visita, ruta: "/es", idioma: "es", dispositivo: "movil", pais: "CO", fuente: "interno", detalle: null, inicio: mas(min),
  segundos: 0, secciones: {}, ultima: null, reservar: null, reserva: false, malos: [], ...o,
});

test("embudo, abandono y procedencia salen de las visitas", () => {
  const c = resumir([
    // Ana llega de Instagram, oprime en el caso y reserva.
    pag("ana", 0, { fuente: "red", detalle: "instagram", secciones: { caso: 30 }, reservar: "caso", ultima: "caso" }),
    pag("ana", 1, { ruta: "/agendar", reserva: true }),
    // Beto llega de Google, abre la agenda (el clic se perdió) y se va.
    pag("beto", 0, { fuente: "buscador", detalle: "google" }),
    pag("beto", 2, { ruta: "/agendar" }),
    // Caro lee dos veces la portada y se va en los precios; oprime algo que no es botón.
    pag("caro", 0, { fuente: "directo", secciones: { caso: 10 }, malos: [{ que: "IMG", seccion: "caso", rabia: false }] }),
    pag("caro", 3, { ultima: "preguntas", malos: [{ que: "IMG", seccion: "caso", rabia: true }] }),
    // Dora entra derecho a la agenda y reserva.
    pag("dora", 0, { ruta: "/agendar", fuente: "correo", reserva: true }),
  ]);
  assert.equal(c.visitas, 4);
  assert.deepEqual(c.embudo, { visitas: 3, clic: 2, agenda: 2, reserva: 1 });
  assert.deepEqual(c.directas, { visitas: 1, reserva: 1 });
  assert.deepEqual(c.fuentes.find((f) => f.clave === "red"), { clave: "red", visitas: 1, reservas: 1 });
  assert.deepEqual(c.salidas, [{ ruta: "/agendar", seccion: null, visitas: 1 }, { ruta: "/es", seccion: "preguntas", visitas: 1 }]);
  assert.deepEqual(c.secciones, [{ ruta: "/es", seccion: "caso", visitas: 2, segundos: 20 }]);
  assert.deepEqual(c.botones, [{ clave: "caso", visitas: 1 }]);
  assert.deepEqual(c.malos, [{ ruta: "/es", seccion: "caso", que: "IMG", visitas: 1, rabia: true }]);
});

test("sin visitas no se inventa nada y el rango se respeta", async () => {
  const vacio = await cifrasEntre(new Date("2030-01-01"), new Date("2030-01-02"));
  assert.deepEqual([vacio.visitas, vacio.embudo.visitas, vacio.salidas.length], [0, 0, 0]);
  await registrarPagina(envio(), cab("10.0.0.6"), new Date("2030-02-01T15:00:00Z"));
  assert.equal((await cifrasEntre(new Date("2030-02-01"), new Date("2030-02-02"))).visitas, 1);
  assert.equal((await cifrasEntre(new Date("2030-02-02"), new Date("2030-02-03"))).visitas, 0);
});
