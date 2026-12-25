import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { decidir } from "./aprobaciones";
import { listarCobros, crearCobro, registrarPago } from "./cobros";
import { calcularComision, comisionPorId, crearRegla, liberarComisiones, listarComisiones, listarReglas, pagarComision } from "./comisiones";
import { aplicarDescuento } from "./descuentos";
import { asegurarEsquema } from "./esquema";
import { crearOportunidad, editarOportunidad, moverEtapa, oportunidadPorId } from "./oportunidades";
import { tienePermiso } from "./permisos";
import { crearPersona } from "./personas";
import { usarProveedorTasas } from "./tasas";
import { crearUsuario } from "./usuarios";

/**
 * Perfil vendedor (docs/crm/spec-vendedor.md §2.1, §5.1 y §8): descuento con
 * tope, comisión pactada al ganar, liberada con el primer pago, pagada con su
 * gasto, y el vendedor viendo solo lo suyo.
 *   SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/comisiones.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
usarProveedorTasas(async (d) => ({ eur: 4000 + Number(d.slice(8, 10)), usd: 3500 + Number(d.slice(8, 10)), fuente: "prueba" }));
let n = 0;

const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};

async function usuario(rol: "dueno" | "socia" | "vendedor"): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: `${rol} ${++n}`, correo: `com${n}+${s}@prueba.dev`, tipo: "humano", rol });
  return { usuario, origen: "ui", alcances: null, claveId: null };
}

/** Producto propio de la prueba: arranque 2.000.000 COP de lista, mensualidad 150.000. */
async function producto(): Promise<number> {
  const p = await sql<{ id: number }>`INSERT INTO crm_productos (nombre) VALUES (${`Producto comisiones ${++n} ${s}`}) RETURNING id`;
  const id = p.rows[0].id;
  await sql`INSERT INTO crm_precios (producto_id, concepto, valor, moneda) VALUES (${id}, 'arranque', 2000000, 'COP'), (${id}, 'mensualidad', 150000, 'COP')`;
  return id;
}

async function lead(a: Actor, responsable: Actor, productoId: number) {
  const p = await crearPersona(a, { nombre: `Cliente ${++n}`, correo: `cli${n}+${s}@prueba.dev`, empresa: `Empresa com ${n} ${s}`, origen: "prueba" });
  const o = await crearOportunidad(a, {
    titulo: `ServiNomic ${n}`, personaId: p.id, empresaId: p.empresa_id, proximoPaso: "Llamar", proximoPasoAt: "2034-06-01",
    responsableId: responsable.usuario.id,
  });
  await sql`UPDATE crm_oportunidades SET producto_id = ${productoId} WHERE id = ${o.id}`;
  return { persona: p, oportunidad: o };
}

const ganar = (a: Actor, id: number) => moverEtapa(a, id, { a: "ganado" });

async function cobroPagado(a: Actor, personaId: number, concepto: "arranque" | "cuota" | "mensualidad" = "arranque") {
  const r = await crearCobro(a, { personaId, concepto, valor: 800000, moneda: "COP", venceAt: "2034-06-01", metodo: "transferencia" });
  assert.equal(r.estado, "creado");
  if (r.estado !== "creado") throw new Error("cobro no creado");
  await registrarPago(a, r.cobro.id, { metodo: "transferencia" });
  return r.cobro.id;
}

test("permisos: el vendedor no ve finanzas generales ni fija precios; la socia (administradora) sí configura comisiones", async () => {
  const v = { tipo: "humano" as const, rol: "vendedor" };
  for (const p of ["finanzas:leer", "finanzas:escribir", "precio:fijar", "comisiones:configurar", "aprobaciones:decidir", "cobros:crear", "usuarios:gestionar"] as const) {
    assert.equal(tienePermiso(v, null, p), false, `el vendedor no debe tener ${p}`);
  }
  for (const p of ["finanzas:propias", "descuento:aplicar", "oportunidad:ganar", "ventas:escribir", "contrato:enviar", "aprobaciones:solicitar"] as const) {
    assert.equal(tienePermiso(v, null, p), true, `el vendedor debe tener ${p}`);
  }
  assert.equal(tienePermiso({ tipo: "humano", rol: "socia" }, null, "comisiones:configurar"), true);
  assert.equal(tienePermiso({ tipo: "humano", rol: "dueno" }, null, "comisiones:configurar"), true);
  assert.equal(tienePermiso({ tipo: "agente", rol: "agente" }, null, "descuento:aplicar"), false);

  await asegurarEsquema();
  const vend = await usuario("vendedor");
  assert.equal(vend.usuario.rol, "vendedor", "un humano puede ser vendedor");
  await assert.rejects(listarCobros(vend), codigo(403, "sin_permiso"));
});

test("descuento: hasta 20 % directo con motivo; 21 % a Aprobaciones; el dueño lo aprueba", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  const prod = await producto();
  const { oportunidad: o } = await lead(dueno, vend, prod);

  await assert.rejects(aplicarDescuento(vend, o.id, { pct: 20 }), codigo(400, "campo_requerido"));
  await assert.rejects(aplicarDescuento(vend, o.id, { pct: 10, motivo: "otro" }), codigo(400, "campo_requerido"));
  await assert.rejects(aplicarDescuento(vend, o.id, { pct: 10, motivo: "porque si" }), codigo(400, "campo_invalido"));

  const r20 = await aplicarDescuento(vend, o.id, { pct: 20, motivo: "permanencia" });
  assert.equal(r20.estado, "aplicado");
  const tras20 = (await oportunidadPorId(o.id))!;
  assert.equal(Number(tras20.valor_arranque), 1600000);
  assert.equal(Number(tras20.valor_mensual), 150000, "la mensualidad queda en lista");
  assert.equal(Number(tras20.descuento_pct), 20);
  assert.equal(tras20.descuento_motivo, "Permanencia larga");

  const r21 = await aplicarDescuento(vend, o.id, { pct: 21, motivo: "cliente_grande" });
  assert.equal(r21.estado, "pendiente");
  assert.equal(Number((await oportunidadPorId(o.id))!.valor_arranque), 1600000, "pedir aprobación no cambia el precio");
  await assert.rejects(aplicarDescuento(vend, o.id, { pct: 25, motivo: "cliente_grande" }), codigo(409, "ya_pendiente"));
  if (r21.estado !== "pendiente") return;
  await assert.rejects(decidir(vend, r21.aprobacion.id, { decision: "aprobar" }), codigo(403, "sin_permiso"));
  await decidir(dueno, r21.aprobacion.id, { decision: "aprobar" });
  const tras21 = (await oportunidadPorId(o.id))!;
  assert.equal(Number(tras21.valor_arranque), 1580000);
  assert.equal(Number(tras21.descuento_pct), 21);

  // El dueño puede fijar precios: pasa del tope sin aprobación. Ganada, ya no se toca.
  assert.equal((await aplicarDescuento(dueno, o.id, { pct: 30, motivo: "contado" })).estado, "aplicado");
  await ganar(dueno, o.id);
  await assert.rejects(aplicarDescuento(dueno, o.id, { pct: 10, motivo: "contado" }), codigo(409, "oportunidad_cerrada"));
});

test("comisión: pactada al ganar con la regla del día, por pagar con el primer pago (una vez), pagada con su gasto", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  const otro = await usuario("vendedor");
  const prod = await producto();
  await assert.rejects(crearRegla(vend, { pct_arranque: 50 }), codigo(403, "sin_permiso"));
  await crearRegla(dueno, { vendedor_id: vend.usuario.id, pct_arranque: 10, pct_mensual: 5, meses_mensual: 2 });

  const { persona, oportunidad: o } = await lead(dueno, vend, prod);
  await aplicarDescuento(vend, o.id, { pct: 20, motivo: "referido" });
  await ganar(vend, o.id);
  const [k] = await listarComisiones(vend);
  assert.ok(k, "nace la comisión del vendedor");
  assert.equal(k.oportunidad_id, o.id);
  assert.equal(k.estado, "pactada");
  // 10 % de 1.600.000 + (5 % de 150.000) × 2 meses, a mano: 160.000 + 15.000.
  assert.equal(Number(k.valor_cop), 175000);
  assert.equal(calcularComision(k.regla, 1600000, 150000), 175000);

  // Cambiar la regla no toca la ya pactada.
  await crearRegla(dueno, { vendedor_id: vend.usuario.id, pct_arranque: 50 });
  assert.equal(Number((await comisionPorId(vend, k.id)).valor_cop), 175000);
  assert.ok((await listarReglas(vend)).length >= 2, "el vendedor ve sus reglas");
  // Y una venta nueva sí se calcula con la regla más reciente: 50 % de la lista (2.000.000).
  const { oportunidad: nueva } = await lead(dueno, vend, prod);
  await aplicarDescuento(vend, nueva.id, { pct: 0 });
  await ganar(vend, nueva.id);
  assert.equal(Number((await listarComisiones(vend)).find((x) => x.oportunidad_id === nueva.id)?.valor_cop), 1000000);

  // Solo lo suyo: otro vendedor no la ve ni por id; el dueño ve todas.
  assert.equal((await listarComisiones(otro)).length, 0);
  await assert.rejects(comisionPorId(otro, k.id), codigo(404, "no_existe"));
  assert.ok((await listarComisiones(dueno)).some((x) => x.id === k.id));

  await assert.rejects(pagarComision(dueno, k.id), codigo(409, "no_por_pagar"));
  const cobroId = await cobroPagado(dueno, persona.id, "arranque");
  const liberada = await comisionPorId(vend, k.id);
  assert.equal(liberada.estado, "por_pagar");
  assert.equal(liberada.cobro_id, cobroId);
  assert.deepEqual(await liberarComisiones({ oportunidadId: o.id }), [], "liberar otra vez no hace nada");
  await assert.rejects(registrarPago(dueno, cobroId, {}), codigo(409, "no_pendiente"));

  await assert.rejects(pagarComision(vend, k.id), codigo(403, "sin_permiso"));
  const pagada = await pagarComision(dueno, k.id, { metodo: "transferencia" });
  assert.equal(pagada.estado, "pagada");
  assert.ok(pagada.gasto_id);
  await assert.rejects(pagarComision(dueno, k.id), codigo(409, "no_por_pagar"));
  const g = await sql<{ n: number; valor: string; categoria: string; tipo: string }>`
    SELECT count(*) OVER ()::int AS n, valor, categoria, tipo FROM crm_gastos WHERE comision_id = ${k.id}`;
  assert.equal(g.rows[0].n, 1, "un solo gasto por comisión");
  assert.equal(Number(g.rows[0].valor), 175000);
  assert.equal(g.rows[0].categoria, "Comisiones de venta");
  assert.equal(g.rows[0].tipo, "variable");
});

test("comisión: la venta caída la anula y volver a ganar la revive; sin vendedor no hay comisión; el pago previo la libera al ganar", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  const prod = await producto();
  const comisionDe = async (oid: number) => (await sql<{ estado: string; valor_cop: string }>`SELECT estado, valor_cop FROM crm_comisiones WHERE oportunidad_id = ${oid}`).rows;

  const { oportunidad: o } = await lead(dueno, vend, prod);
  await aplicarDescuento(vend, o.id, { pct: 0 });
  await ganar(vend, o.id);
  assert.equal((await comisionDe(o.id))[0].estado, "pactada");
  await moverEtapa(vend, o.id, { a: "perdido", motivoPerdidaClave: "otro", motivoPerdida: "Se echó para atrás" });
  assert.equal((await comisionDe(o.id))[0].estado, "anulada");
  await ganar(vend, o.id);
  const revivida = await comisionDe(o.id);
  assert.equal(revivida.length, 1, "una por venta");
  assert.equal(revivida[0].estado, "pactada");

  // Responsable que no es vendedor (el dueño): no hay comisión.
  const { oportunidad: propia } = await lead(dueno, dueno, prod);
  await aplicarDescuento(dueno, propia.id, { pct: 0 });
  await ganar(dueno, propia.id);
  assert.equal((await comisionDe(propia.id)).length, 0);

  // La cuota inicial entró antes de marcarla ganada: queda por pagar de una.
  const { persona, oportunidad: previa } = await lead(dueno, vend, prod);
  await aplicarDescuento(vend, previa.id, { pct: 10, motivo: "contado" });
  await cobroPagado(dueno, persona.id, "cuota");
  await ganar(vend, previa.id);
  assert.equal((await comisionDe(previa.id))[0].estado, "por_pagar");

  // Oportunidad sin empresa propia (solo la persona, como las del backfill): la empresa de la persona cuenta.
  const { persona: p3, oportunidad: o3 } = await lead(dueno, vend, prod);
  await sql`UPDATE crm_oportunidades SET empresa_id = NULL WHERE id = ${o3.id}`;
  await aplicarDescuento(vend, o3.id, { pct: 0 });
  await ganar(vend, o3.id);
  await cobroPagado(dueno, p3.id, "arranque");
  assert.equal((await comisionDe(o3.id))[0].estado, "por_pagar");

  // Una mensualidad suelta de la empresa (sin suscripción de esta venta) no libera.
  const { persona: p2, oportunidad: o2 } = await lead(dueno, vend, prod);
  await aplicarDescuento(vend, o2.id, { pct: 0 });
  await ganar(vend, o2.id);
  await cobroPagado(dueno, p2.id, "mensualidad");
  assert.equal((await comisionDe(o2.id))[0].estado, "pactada");
});

test("responsable: el vendedor no se pasa leads ajenos (la comisión es del responsable); sí toma uno libre", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  const prod = await producto();
  const { oportunidad: deVictor } = await lead(dueno, dueno, prod);
  await assert.rejects(editarOportunidad(vend, deVictor.id, { responsableId: vend.usuario.id }), codigo(403, "sin_permiso"));
  const { oportunidad: suya } = await lead(dueno, vend, prod);
  await assert.rejects(editarOportunidad(vend, suya.id, { responsableId: null }), codigo(403, "sin_permiso"));
  await editarOportunidad(vend, suya.id, { titulo: "Cambio de título" }); // lo demás sí lo edita
  const { oportunidad: libre } = await lead(dueno, dueno, prod);
  await editarOportunidad(dueno, libre.id, { responsableId: null });
  assert.equal((await editarOportunidad(vend, libre.id, { responsableId: vend.usuario.id })).responsable_id, vend.usuario.id);
  assert.equal((await editarOportunidad(dueno, deVictor.id, { responsableId: vend.usuario.id })).responsable_id, vend.usuario.id, "el dueño asigna");
});
