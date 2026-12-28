import assert from "node:assert/strict";
import { test } from "node:test";
import Stripe from "stripe";
import { sql } from "@/lib/db";
import { getPaymentLink } from "@/lib/payments";
import type { Actor } from "./actor";
import { cobroPorId, crearCobro } from "./cobros";
import { asegurarEsquema } from "./esquema";
import { crearPersona } from "./personas";
import { usarProveedorTasas } from "./tasas";
import { crearUsuario } from "./usuarios";

/**
 * El aviso de pago de Stripe: si el CRM no lo pudo anotar, se pide reintento;
 * el reintento lo anota con la fecha del pago y repetirlo no cambia nada.
 *   npm test -- webhook-stripe
 */
process.env.STRIPE_SECRET_KEY ??= "sk_test_pruebas";
const SECRETO = (process.env.STRIPE_WEBHOOK_SECRET ??= "whsec_pruebas");
usarProveedorTasas(async () => ({ eur: 4000, usd: 3500, fuente: "prueba" }));

const PAGADO = new Date("2031-03-12T15:00:00Z");

async function avisar(paymentId: string, secreto = SECRETO) {
  const { POST } = await import("@/app/api/webhooks/stripe/route");
  const payload = JSON.stringify({
    id: "evt_prueba", object: "event", type: "checkout.session.completed", created: PAGADO.getTime() / 1000,
    data: { object: { id: "cs_prueba", object: "checkout.session", metadata: { paymentId } } },
  });
  const firma = Stripe.webhooks.generateTestHeaderString({ payload, secret: secreto });
  return (await POST(new Request("http://local/api/webhooks/stripe", { method: "POST", body: payload, headers: { "stripe-signature": firma } }))).status;
}

test("pago de Stripe: si el CRM falla pide reintento, y el reintento lo anota una sola vez", async () => {
  await asegurarEsquema();
  const s = Date.now();
  const { usuario } = await crearUsuario(null, { nombre: "Dueño", correo: `stripe+${s}@prueba.dev`, tipo: "humano", rol: "dueno" });
  const dueno: Actor = { usuario, origen: "ui", alcances: null, claveId: null };
  const p = await crearPersona(dueno, { nombre: "Clienta Stripe", correo: `cs+${s}@prueba.dev`, empresa: `Aseo Stripe ${s}`, origen: "prueba" });
  const r = await crearCobro(dueno, { personaId: p.id, valor: 100, moneda: "EUR", venceAt: "2031-03-20", metodo: "stripe", descripcion: "Arranque" }, new Date("2031-03-10T15:00:00Z"));
  assert.ok(r.estado === "creado");
  const enlace = r.cobro.payment_link_id!;
  const estado = async () => (await cobroPorId(null, r.cobro.id)).estado;

  assert.equal(await avisar(enlace, "whsec_otro"), 400, "sin firma válida no se toca nada");
  assert.equal(await estado(), "pendiente");

  await sql`ALTER TABLE crm_cobros RENAME TO crm_cobros_caida`;
  try {
    assert.equal(await avisar(enlace), 500, "si no quedó anotado, Stripe tiene que reintentar");
  } finally {
    await sql`ALTER TABLE crm_cobros_caida RENAME TO crm_cobros`;
  }
  assert.equal(await estado(), "pendiente");

  for (const vez of ["el reintento", "un aviso repetido"]) {
    assert.equal(await avisar(enlace), 200, vez);
    const c = await cobroPorId(null, r.cobro.id);
    assert.equal(c.estado, "pagado", vez);
    assert.equal(new Date(c.pagado_at!).toISOString(), PAGADO.toISOString(), "cuenta la fecha del pago, no la del reintento");
    assert.equal(new Date((await getPaymentLink(enlace))!.paid_at!).toISOString(), PAGADO.toISOString());
  }
  const veces = await sql`SELECT 1 FROM crm_auditoria WHERE accion = 'pagar' AND entidad = 'cobro' AND entidad_id = ${String(r.cobro.id)}`;
  assert.equal(veces.rows.length, 1);
  assert.equal(await avisar("pay_no_existe"), 200, "un enlace desconocido no se reintenta");
});
