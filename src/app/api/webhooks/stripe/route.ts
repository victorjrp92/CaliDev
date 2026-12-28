import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getPaymentLink, savePaymentLink } from '@/lib/payments';
import { marcarPagadoPorLink } from '@/lib/crm/cobros';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

/**
 * Pagos de Stripe. Solo se responde 200 cuando el pago quedó anotado en el
 * enlace y en el CRM: ante un error se responde 500 y Stripe reintenta. Repetir
 * el aviso no duplica nada y conserva la fecha en que se pagó de verdad.
 */
export async function POST(request: Request) {
  const body = await request.text();
  const sig = request.headers.get('stripe-signature')!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const paymentId = session.metadata?.paymentId;
    if (paymentId) {
      const pagadoAt = new Date(event.created * 1000);
      try {
        const link = await getPaymentLink(paymentId);
        if (link && link.status !== 'paid') {
          link.status = 'paid';
          link.stripe_session_id = session.id;
          link.paid_at = pagadoAt.toISOString();
          await savePaymentLink(link);
        }
        // Si el enlace salió de un cobro del CRM, queda pagado allí con la tasa del día.
        await marcarPagadoPorLink(paymentId, pagadoAt);
      } catch (e) {
        console.error('Stripe: el pago no quedó anotado; se pide reintento', paymentId, e);
        return NextResponse.json({ error: 'Not recorded, retry' }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ received: true });
}
