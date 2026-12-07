import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { periodosDebidos, proximoCargo } from "./categorias-finanzas";
import { asegurarEsquema } from "./esquema";
import { exportarCsv, resumen } from "./finanzas";
import { borrarGasto, crearGasto, editarGasto, listarGastos } from "./gastos";
import { crearIngreso } from "./ingresos";
import { crearRecurrente, editarRecurrente, ponerAlDia } from "./recurrentes";
import { usarProveedorTasas } from "./tasas";
import { crearUsuario } from "./usuarios";

/**
 * Finanzas completas (7-dic-2026): fijos y suscripciones que se apuntan solos,
 * gastos fijos/variables por categoría y otros ingresos.
 *   SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/finanzas-completas.test.ts
 *
 * Tasa falsa y determinista (EUR 4000 + día, USD 3500 + día) sobre 2033, un
 * año que ninguna otra prueba toca; los totales globales se miden por diferencia.
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
usarProveedorTasas(async (d) => ({ eur: 4000 + Number(d.slice(8, 10)), usd: 3500 + Number(d.slice(8, 10)), fuente: "prueba" }));

async function dueno(): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: "Dueño finanzas completas", correo: `fc+${s}@prueba.dev`, tipo: "humano", rol: "dueno" });
  return { usuario, origen: "ui", alcances: null, claveId: null };
}

test("calendario: mensual, anual, día 31 en febrero, fin y próximo cargo", () => {
  const m = { frecuencia: "mensual" as const, dia: 31, mes: null, inicio: "2033-01-01", fin: null };
  assert.deepEqual(periodosDebidos(m, "2033-03-30"), ["2033-01", "2033-02"]); // el 31 de marzo aún no llegó
  assert.equal(proximoCargo(m, "2033-02-10"), "2033-02-28");
  assert.deepEqual(periodosDebidos({ ...m, fin: "2033-01-31" }, "2033-06-01"), ["2033-01"]);
  const a = { frecuencia: "anual" as const, dia: 15, mes: 3, inicio: "2033-01-01", fin: null };
  assert.deepEqual(periodosDebidos(a, "2034-03-15"), ["2033-03", "2034-03"]);
  assert.equal(proximoCargo(a, "2034-03-15"), "2035-03-15");
  // El cargo de un día anterior al inicio no cuenta.
  assert.deepEqual(periodosDebidos({ ...m, dia: 5, inicio: "2033-01-10" }, "2033-02-20"), ["2033-02"]);
});

test("un fijo se apunta solo, una vez por mes, y omitir un mes no lo vuelve a apuntar ni lo suma", async () => {
  await asegurarEsquema();
  const a = await dueno();
  const AHORA = new Date("2033-03-20T15:00:00Z");
  const antes = await resumen(a, { mes: "2033-03" }, AHORA);

  const { recurrente: vercel, apuntados } = await crearRecurrente(a, {
    clase: "suscripcion", proveedor: `Vercel ${s}`, concepto: "Pro", categoria: "Hosting e infraestructura",
    valor: 20, moneda: "USD", frecuencia: "mensual", dia: 5, inicio: "2033-01-01", metodo: "tarjeta",
  }, AHORA);
  assert.equal(apuntados, 3, "enero, febrero y marzo ya tocaban");
  const { recurrente: dominio } = await crearRecurrente(a, {
    clase: "suscripcion", proveedor: `Dominio ${s}`, concepto: "calidev.dev", categoria: "Dominios y correo",
    valor: 240_000, frecuencia: "anual", dia: 10, mes: 3, inicio: "2033-01-01",
  }, AHORA);
  assert.equal(dominio.mensual, 20_000);
  assert.equal(dominio.proximo, "2034-03-10");

  // Dos puestas al día seguidas no duplican nada.
  assert.equal((await ponerAlDia(AHORA)).apuntados, 0);
  const deVercel = async () => (await sql<{ periodo: string; estado: string; tasa_cop: string; fecha: string }>`
    SELECT periodo, estado, tasa_cop, fecha::text AS fecha FROM crm_gastos WHERE recurrente_id = ${vercel.id} ORDER BY periodo`).rows;
  const filas = await deVercel();
  assert.deepEqual(filas.map((f) => f.periodo), ["2033-01", "2033-02", "2033-03"]);
  assert.equal(Number(filas[2].tasa_cop), 3505, "la tasa es la del día del cargo, no la de hoy");

  // Omitir marzo: queda saltado, no vuelve y no suma.
  const marzo = (await listarGastos(a, { desde: "2033-03-01", hasta: "2033-03-31" })).find((g) => g.recurrente_id === vercel.id)!;
  assert.equal(await borrarGasto(a, marzo.id), "omitido");
  await ponerAlDia(AHORA);
  assert.deepEqual((await deVercel()).map((f) => `${f.periodo}:${f.estado}`), ["2033-01:apuntado", "2033-02:apuntado", "2033-03:saltado"]);

  // Un variable y otro ingreso en marzo.
  const cafe = await crearGasto(a, { proveedor: `Café ${s}`, concepto: "Reunión", valor: 50_000, tipo: "variable", categoria: "Comidas y representación", fecha: "2033-03-12" }, AHORA);
  assert.equal(cafe.tipo, "variable");
  await crearIngreso(a, { fuente: `Cliente suelto ${s}`, concepto: "Landing", categoria: "Desarrollo a medida", valor: 1_000_000, fecha: "2033-03-15", metodo: "transferencia" }, AHORA);
  await assert.rejects(crearIngreso(a, { fuente: "x", concepto: "x", categoria: "Otros", valor: 1, fecha: "2033-03-21" }, AHORA), /futuro/);

  const r = await resumen(a, { mes: "2033-03" }, AHORA);
  const dif = (k: "gastos_fijos_mes_cop" | "gastos_variables_mes_cop" | "gastos_mes_cop" | "ingreso_otros_cop" | "ingreso_mes_cop") => Math.round((r[k] - antes[k]) * 100) / 100;
  assert.equal(dif("gastos_fijos_mes_cop"), 240_000, "solo el dominio: Vercel de marzo está omitido");
  assert.equal(dif("gastos_variables_mes_cop"), 50_000);
  assert.equal(dif("gastos_mes_cop"), 290_000);
  assert.equal(dif("ingreso_otros_cop"), 1_000_000);
  assert.equal(dif("ingreso_mes_cop"), 1_000_000, "el otro ingreso suma al ingreso del mes");
  assert.ok(r.ingresos_por_categoria.some((p) => p.categoria === "Desarrollo a medida"));
  assert.ok(r.gastos_por_categoria.some((p) => p.categoria === "Dominios y correo" && p.tipo === "fijo"));
  // Costo fijo mensual: Vercel 20 USD a la tasa de hoy (día 20) + el dominio en doceavos.
  assert.equal(Math.round((r.costo_fijo.suscripciones_cop - antes.costo_fijo.suscripciones_cop) * 100) / 100, 20 * 3520 + 20_000);
  assert.ok(r.proximas_renovaciones.some((x) => x.id === vercel.id && x.fecha === "2033-04-05"));

  // El CSV no saca el mes omitido y trae la categoría.
  const { csv } = await exportarCsv(a, { mes: "2033-03" }, AHORA);
  assert.ok(!csv.includes(`Vercel ${s}`), "un mes omitido no va al contador");
  assert.match(csv, new RegExp(`Dominio ${s};calidev\\.dev;.*;Dominios y correo;fijo`));
  assert.match(csv, new RegExp(`ingreso;2033-03-15;Cliente suelto ${s};Landing;.*;transferencia;;Desarrollo a medida;`));

  // Devolver el mes omitido y corregir su valor (el cargo real fue otro).
  const vuelta = await editarGasto(a, marzo.id, { estado: "apuntado", valor: 23 }, AHORA);
  assert.equal(vuelta.estado, "apuntado");
  assert.equal(vuelta.valor_cop, 23 * 3505);
  await assert.rejects(editarGasto(a, cafe.id, { estado: "saltado" }, AHORA), /Solo se omite/);

  // Pausar deja de apuntar los meses siguientes.
  await editarRecurrente(a, vercel.id, { activo: false }, AHORA);
  assert.equal((await ponerAlDia(new Date("2033-05-20T15:00:00Z"))).errores.length, 0);
  assert.equal((await deVercel()).length, 3, "pausado: abril y mayo no se apuntan");
});
