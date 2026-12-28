import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import { asegurarEsquema, crearUnaVez } from "./esquema";

/**
 * El esquema corre una vez por versión aunque arranquen muchas instancias a la
 * vez (16-dic-2026: veinte arranques en paralelo con sus ALTER TABLE colgaron
 * la base). Si falla, otra instancia lo reintenta.
 *   SUPABASE_DB_URL=… npx tsx --test src/lib/crm/esquema.test.ts
 */
const v = `prueba-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

test("el esquema real queda creado y marcado con su versión", async () => {
  await asegurarEsquema();
  const r = await sql<{ n: string }>`SELECT COUNT(*) AS n FROM crm_esquema WHERE terminado_at IS NOT NULL`;
  assert.ok(Number(r.rows[0].n) >= 1);
});

test("cinco arranques a la vez: lo corre uno solo y todos esperan a que termine", async () => {
  let veces = 0;
  let terminado = false;
  const hacer = async () => {
    veces++;
    await new Promise((r) => setTimeout(r, 300));
    terminado = true;
  };
  const vistos = await Promise.all(Array.from({ length: 5 }, () => crearUnaVez(`${v}-a`, hacer, { intentos: 40, ms: 50 }).then(() => terminado)));
  assert.equal(veces, 1);
  assert.deepEqual(vistos, [true, true, true, true, true], "nadie sigue antes de que el esquema termine");
  await crearUnaVez(`${v}-a`, hacer);
  assert.equal(veces, 1, "con la versión ya hecha no se vuelve a correr");
});

test("si falla, borra su reclamo y el siguiente arranque lo reintenta", async () => {
  await assert.rejects(crearUnaVez(`${v}-b`, async () => { throw new Error("caída a medias"); }), /caída a medias/);
  let veces = 0;
  await crearUnaVez(`${v}-b`, async () => { veces++; });
  assert.equal(veces, 1);
});

test("un reclamo de hace más de 2 minutos sin terminar se retoma (la instancia murió)", async () => {
  await sql`INSERT INTO crm_esquema (version, empezado_at) VALUES (${`${v}-c`}, NOW() - INTERVAL '3 minutes')`;
  let veces = 0;
  await crearUnaVez(`${v}-c`, async () => { veces++; });
  assert.equal(veces, 1);
});

test("un reclamo reciente sin terminar hace esperar y, si no termina, falla en vez de colgar", async () => {
  await sql`INSERT INTO crm_esquema (version) VALUES (${`${v}-d`})`;
  let veces = 0;
  await assert.rejects(crearUnaVez(`${v}-d`, async () => { veces++; }, { intentos: 3, ms: 20 }), /no terminó a tiempo/);
  assert.equal(veces, 0);
});
