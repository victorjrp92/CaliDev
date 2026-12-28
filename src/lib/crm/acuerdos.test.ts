import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Correo } from "@/lib/delegar/correos/enviar";
import { acuerdoPorId, cancelarAcuerdo, proponerAcuerdo, revisarAcuerdos } from "./acuerdos";
import type { Actor } from "./actor";
import { proponerRecordatorios } from "./agentes/cobros";
import { anularCobro, crearCobro, registrarPago } from "./cobros";
import { usarEnviador } from "./contratos";
import { asegurarEsquema } from "./esquema";
import { crearPersona } from "./personas";
import { usarProveedorTasas } from "./tasas";
import { crearUsuario } from "./usuarios";

/**
 * Acuerdos de pago (7-dic-2026): proponer aparta las cuotas, firmar las
 * reprograma en un solo paso, sin firma caducan a los 7 días.
 *   SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/acuerdos.test.ts
 *
 * Fechas en 2034, que ninguna otra prueba toca; tasa falsa y determinista.
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
usarProveedorTasas(async (d) => ({ eur: 4000 + Number(d.slice(8, 10)), usd: 3500 + Number(d.slice(8, 10)), fuente: "prueba" }));
const enviados: Correo[] = [];
usarEnviador(async (c) => {
  enviados.push(c);
  return true;
});

const AHORA = new Date("2034-05-10T15:00:00Z");
const enDias = (n: number) => new Date(AHORA.getTime() + n * 864e5);
let n = 0;

const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};

async function dueno(): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: "Dueño acuerdos", correo: `ac${++n}+${s}@prueba.dev`, tipo: "humano", rol: "dueno" });
  return { usuario, origen: "ui", alcances: null, claveId: null };
}

/** Un cliente con dos cuotas vencidas. */
async function cliente(a: Actor, moneda: "EUR" | "COP", valores: [number, number]) {
  const p = await crearPersona(a, { nombre: `Cliente ${++n}`, correo: `cli${n}+${s}@prueba.dev`, empresa: `Empresa ${n} ${s}`, origen: "prueba" });
  const ids: number[] = [];
  for (const [i, v] of valores.entries()) {
    const r = await crearCobro(a, {
      personaId: p.id, concepto: "cuota", descripcion: `Cuota ${i + 1} del proyecto`, valor: v, moneda,
      venceAt: i === 0 ? "2034-04-01" : "2034-05-01", metodo: moneda === "COP" ? "transferencia" : "stripe",
    }, AHORA);
    assert.equal(r.estado, "creado");
    if (r.estado === "creado") ids.push(r.cobro.id);
  }
  return { persona: p, ids };
}

const cobros = async (ids: number[]) =>
  (await sql<{ id: number; estado: string; motivo_anulacion: string | null; acuerdo_pendiente_id: number | null; payment_link_id: string | null }>`
    SELECT id, estado, motivo_anulacion, acuerdo_pendiente_id, payment_link_id FROM crm_cobros WHERE id = ANY(${ids}::int[]) ORDER BY id`).rows;
const estadoEnlace = async (id: string | null) => (await sql<{ status: string }>`SELECT status FROM payment_links WHERE id = ${id}`).rows[0]?.status;
const firmar = (contratoId: number) => sql`UPDATE contrato_firmantes SET firmado_at = ${AHORA.toISOString()} WHERE contrato_id = ${contratoId}`;
const contratoExiste = async (id: number) => (await sql`SELECT 1 FROM contratos WHERE id = ${id}`).rows.length > 0;

test("proponer aparta las cuotas; al firmar se reprograman una sola vez", async () => {
  await asegurarEsquema();
  const a = await dueno();
  const { persona, ids } = await cliente(a, "EUR", [300, 200]);
  const plan = [{ valor: 275, vence: "2034-06-01" }, { valor: 275, vence: "2034-07-01" }];

  // Validaciones antes de tocar nada.
  await assert.rejects(proponerAcuerdo(a, { cobro_ids: ids, cuotas: plan, motivo: "Flujo de caja", recargo_pct: 5 }, AHORA), codigo(400, "no_cuadra"));
  await assert.rejects(proponerAcuerdo(a, { cobro_ids: ids, cuotas: plan, motivo: "" , recargo_pct: 10 }, AHORA), codigo(400, "campo_requerido"));
  await assert.rejects(proponerAcuerdo(a, { cobro_ids: ids, cuotas: [{ valor: 550, vence: "2034-05-09" }], motivo: "x", recargo_pct: 10 }, AHORA), codigo(400, "campo_invalido"));
  assert.ok((await cobros(ids)).every((c) => c.acuerdo_pendiente_id === null), "un intento rechazado no aparta nada");

  const antes = enviados.length;
  const r = await proponerAcuerdo(a, { cobro_ids: ids, cuotas: plan, motivo: "Flujo de caja", recargo_pct: 10 }, AHORA);
  const ac = r.acuerdo;
  assert.equal(ac.estado, "esperando");
  assert.equal(Number(ac.total_original), 500);
  assert.equal(Number(ac.recargo), 50, "10 % de 500");
  assert.equal(Number(ac.total), 550);
  assert.equal(ac.vence_firma, "2034-05-17");
  assert.equal(r.aviso, null);
  assert.equal(enviados.length, antes + 1, "el enlace de firma salió por correo");
  assert.equal(enviados.at(-1)!.para, persona.correo);
  assert.ok(ac.enlace, "quien tiene contrato:enviar ve el enlace para mandarlo por WhatsApp");
  const firmantes = (await sql<{ rol: string }>`SELECT rol FROM contrato_firmantes WHERE contrato_id = ${ac.contrato_id}`).rows;
  assert.deepEqual(firmantes.map((f) => f.rol), ["cliente"], "firma solo el cliente");
  const doc = (await sql<{ html: string }>`SELECT html FROM contratos WHERE id = ${ac.contrato_id}`).rows[0].html;
  assert.match(doc, /Cuota 2 de 2/);
  assert.match(doc, /10 % de lo adeudado/);
  assert.ok((await cobros(ids)).every((c) => c.acuerdo_pendiente_id === ac.id));

  // Apartadas: ni otro acuerdo, ni anularlas, ni recordarlas.
  await assert.rejects(proponerAcuerdo(a, { cobro_ids: [ids[0]], cuotas: [{ valor: 300, vence: "2034-06-01" }], motivo: "otra" }, AHORA), codigo(409, "en_acuerdo"));
  await assert.rejects(anularCobro(a, ids[0], "no"), codigo(409, "en_acuerdo"));
  const rc = await proponerRecordatorios(AHORA);
  assert.ok(rc.en_acuerdo >= 2);
  const recordados = (await sql`SELECT 1 FROM crm_aprobaciones WHERE tipo = 'recordar_cobro' AND entidad_id = ANY(${ids.map(String)}::text[])`).rows;
  assert.equal(recordados.length, 0, "el agente de cobros no recuerda cuotas en acuerdo");

  // Sin firma no se aplica.
  assert.equal((await revisarAcuerdos(AHORA, { contratoId: ac.contrato_id })).aplicados, 0);

  // Firma → se aplica.
  const viejos = await cobros(ids);
  await firmar(ac.contrato_id!);
  assert.equal((await revisarAcuerdos(AHORA, { contratoId: ac.contrato_id })).aplicados, 1);
  for (const c of await cobros(ids)) {
    assert.equal(c.estado, "anulado");
    assert.equal(c.motivo_anulacion, `Reprogramado por el acuerdo de pago N.º ${ac.id}`);
    assert.equal(c.acuerdo_pendiente_id, null);
  }
  for (const v of viejos) assert.equal(await estadoEnlace(v.payment_link_id), "cancelled", "el enlace viejo de Stripe ya no cobra");
  const f = await acuerdoPorId(a, ac.id, AHORA);
  assert.equal(f.estado, "firmado");
  assert.equal(f.cumplimiento, "al_dia");
  assert.equal(f.enlace, undefined);
  assert.deepEqual(f.cuotas.map((c) => [c.n, Number(c.valor), c.vence_at, c.estado]), [[1, 275, "2034-06-01", "pendiente"], [2, 275, "2034-07-01", "pendiente"]]);
  const nuevos = (await sql<{ payment_link_id: string | null }>`SELECT payment_link_id FROM crm_cobros WHERE acuerdo_id = ${ac.id}`).rows;
  for (const c of nuevos) assert.equal(await estadoEnlace(c.payment_link_id), "pending", "cada cuota nueva tiene su enlace de Stripe");

  // Idempotente: otra revisión (o dos firmas a la vez) no duplica cuotas.
  assert.equal((await revisarAcuerdos(AHORA)).aplicados, 0);
  assert.equal((await acuerdoPorId(a, ac.id, AHORA)).cuotas.length, 2);
  // Una cuota nueva vencida sin pagar → incumplido.
  assert.equal((await acuerdoPorId(a, ac.id, new Date("2034-06-05T15:00:00Z"))).cumplimiento, "incumplido");
  await assert.rejects(cancelarAcuerdo(a, ac.id, "ya no"), codigo(409, "no_esperando"));
});

test("sin firma caduca a los 7 días: el documento se borra y las cuotas vuelven", async () => {
  await asegurarEsquema();
  const a = await dueno();
  const { ids } = await cliente(a, "COP", [1_000_000, 500_000]);
  const r = await proponerAcuerdo(a, {
    cobro_ids: ids, motivo: "Más tiempo", recargo: 60_000, enviar: false,
    cuotas: [{ valor: 520_000, vence: "2034-06-15" }, { valor: 520_000, vence: "2034-07-15" }, { valor: 520_000, vence: "2034-08-15" }],
  }, AHORA);
  assert.equal(r.envio, null);
  const ac = r.acuerdo;

  assert.equal((await revisarAcuerdos(enDias(7))).vencidos, 0, "el día 7 todavía se puede firmar");
  assert.equal((await acuerdoPorId(a, ac.id)).estado, "esperando");
  await revisarAcuerdos(enDias(8));
  const v = await acuerdoPorId(a, ac.id);
  assert.equal(v.estado, "vencido");
  assert.equal(await contratoExiste(ac.contrato_id!), false, "el enlace de firma deja de servir");
  assert.ok((await cobros(ids)).every((c) => c.estado === "pendiente" && c.acuerdo_pendiente_id === null));
  // Libres otra vez: se puede proponer otro.
  const otro = await proponerAcuerdo(a, { cobro_ids: ids, motivo: "Segundo intento", enviar: false, cuotas: [{ valor: 1_500_000, vence: "2034-06-30" }] }, enDias(8));
  assert.equal(otro.acuerdo.estado, "esperando");

  // Cancelar a mano: igual que caducar, con motivo.
  const c = await cancelarAcuerdo(a, otro.acuerdo.id, "El cliente pagó de contado", enDias(8));
  assert.equal(c.estado, "cancelado");
  assert.equal(c.cierre_motivo, "El cliente pagó de contado");
  assert.equal(await contratoExiste(otro.acuerdo.contrato_id!), false);
  assert.ok((await cobros(ids)).every((x) => x.acuerdo_pendiente_id === null));
});

test("si una cuota se paga antes de aplicar, el acuerdo se cancela (firmado o no)", async () => {
  await asegurarEsquema();
  const a = await dueno();
  const plan = [{ valor: 250_000, vence: "2034-06-10" }, { valor: 250_000, vence: "2034-07-10" }];

  // Pagada antes de firmar.
  const x = await cliente(a, "COP", [300_000, 200_000]);
  const r1 = await proponerAcuerdo(a, { cobro_ids: x.ids, motivo: "Plazo", enviar: false, cuotas: plan }, AHORA);
  await registrarPago(a, x.ids[0], {}, AHORA);
  assert.equal((await revisarAcuerdos(AHORA)).aplicados, 0);
  const c1 = await acuerdoPorId(a, r1.acuerdo.id);
  assert.equal(c1.estado, "cancelado");
  assert.match(c1.cierre_motivo!, new RegExp(`La cuota ${x.ids[0]} se pagó`));
  assert.equal((await cobros([x.ids[1]]))[0].acuerdo_pendiente_id, null);

  // Firmada, pero una cuota se pagó antes de aplicar: no se crean cuotas nuevas.
  const y = await cliente(a, "COP", [300_000, 200_000]);
  const r2 = await proponerAcuerdo(a, { cobro_ids: y.ids, motivo: "Plazo", enviar: false, cuotas: plan }, AHORA);
  await registrarPago(a, y.ids[1], {}, AHORA);
  await firmar(r2.acuerdo.contrato_id!);
  const rv = await revisarAcuerdos(AHORA, { contratoId: r2.acuerdo.contrato_id });
  assert.deepEqual([rv.aplicados, rv.cancelados], [0, 1]);
  const c2 = await acuerdoPorId(a, r2.acuerdo.id);
  assert.equal(c2.estado, "cancelado");
  assert.match(c2.cierre_motivo!, /^Firmado, pero/);
  assert.equal(c2.cuotas.length, 0);
  assert.equal((await cobros([y.ids[0]]))[0].estado, "pendiente", "la otra cuota sigue como estaba");
});
