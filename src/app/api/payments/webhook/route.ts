import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStripe } from '@/lib/stripe';
import type Stripe from 'stripe';

/**
 * POST /api/payments/webhook
 *
 * Stripe Webhook Handler — ANBAY Servicios
 *
 * Procesa eventos de Stripe para sincronizar pagos con la base de datos:
 *
 * - checkout.session.completed (auto-capture): Credit purchase → add credits to wallet
 * - checkout.session.completed (manual capture): Escrow hold → set status to HELD
 * - payment_intent.payment_failed: Mark payment as FAILED
 * - charge.refunded: Handle refunds
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const stripe = getStripe();

    // ── Verify webhook signature ──
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    let event: Stripe.Event;

    if (webhookSecret && webhookSecret !== 'whsec_anbay_test_placeholder') {
      const signature = request.headers.get('stripe-signature');
      if (!signature) {
        return NextResponse.json(
          { error: 'Firma de webhook ausente.' },
          { status: 400 }
        );
      }

      try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
      } catch (err: unknown) {
        const error = err as Error;
        console.error('[Stripe:Webhook] Signature verification failed:', error.message);
        return NextResponse.json(
          { error: 'Verificación de firma fallida.' },
          { status: 400 }
        );
      }
    } else {
      // Dev mode — no webhook secret configured, parse directly
      console.warn('[Stripe:Webhook] Modo desarrollo — sin verificación de firma.');
      event = JSON.parse(body) as Stripe.Event;
    }

    // ── Handle events ──
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutComplete(session);
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentFailed(paymentIntent);
        break;
      }

      case 'payment_intent.requires_action': {
        // Manual capture PaymentIntent waiting for capture — already authorized
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        console.log(`[Stripe:Webhook] PaymentIntent ${paymentIntent.id} requires action.`);
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        await handleRefund(charge);
        break;
      }

      default:
        console.log(`[Stripe:Webhook] Evento no manejado: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[Stripe:Webhook] Error:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor.' },
      { status: 500 }
    );
  }
}

/**
 * Handle checkout.session.completed
 * Two cases:
 * 1. CREDIT_PURCHASE (auto-capture): Credits the wallet immediately
 * 2. ESCROW_HOLD (manual capture): Updates payment status to PROCESSING, marks escrow as HELD
 */
async function handleCheckoutComplete(session: Stripe.Checkout.Session) {
  const paymentIntentId = session.payment_intent as string;
  const metadata = session.metadata || {};
  const flow = metadata.flow;

  console.log(`[Stripe:Webhook] Checkout completed: ${session.id}, flow: ${flow}, PI: ${paymentIntentId}`);

  if (!flow) {
    console.warn('[Stripe:Webhook] No flow metadata in session, skipping.');
    return;
  }

  if (flow === 'CREDIT_PURCHASE') {
    await handleCreditPurchase(session, metadata);
  } else if (flow === 'ESCROW_HOLD') {
    await handleEscrowHold(session, metadata);
  }
}

/**
 * Flow A: Credit Purchase — Add credits to wallet
 */
async function handleCreditPurchase(session: Stripe.Checkout.Session, metadata: Record<string, string>) {
  const userId = metadata.userId;
  const credits = parseInt(metadata.credits || '0', 10);
  const amount = parseFloat(metadata.amount || '0');
  const walletId = metadata.walletId;

  if (!userId || credits <= 0) {
    console.error('[Stripe:Webhook] Invalid credit purchase metadata.');
    return;
  }

  // Update Payment record
  await db.payment.updateMany({
    where: { stripePaymentIntentId: session.payment_intent as string, flow: 'CREDIT_PURCHASE' },
    data: { status: 'SUCCEEDED' },
  });

  // Credit the wallet
  if (walletId) {
    await db.wallet.update({
      where: { id: walletId },
      data: {
        balance: { increment: credits },
        totalEarned: { increment: credits },
      },
    });

    // Create credit transaction
    await db.creditTransaction.create({
      data: {
        walletId,
        type: 'CREDIT_PURCHASE',
        amount: credits,
        description: `Recarga de ${credits} créditos — ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount)}`,
        referenceId: session.id,
      },
    });

    console.log(`[Stripe:Webhook] Credits added: ${credits} to user ${userId}`);
  }
}

/**
 * Flow B: Escrow Hold — Mark escrow as HELD
 */
async function handleEscrowHold(session: Stripe.Checkout.Session, metadata: Record<string, string>) {
  const ticketId = metadata.ticketId;
  const bidId = metadata.bidId;

  if (!ticketId || !bidId) {
    console.error('[Stripe:Webhook] Invalid escrow hold metadata.');
    return;
  }

  // Update Payment record to PROCESSING (authorized, awaiting capture)
  await db.payment.updateMany({
    where: {
      stripePaymentIntentId: session.payment_intent as string,
      flow: 'ESCROW_HOLD',
    },
    data: { status: 'PROCESSING' },
  });

  // Update escrow to HELD
  const escrow = await db.escrowTransaction.findFirst({
    where: { ticketId, bidId },
  });

  if (escrow && escrow.status === 'PENDING') {
    await db.escrowTransaction.update({
      where: { id: escrow.id },
      data: {
        status: 'HELD',
        heldAt: new Date(),
      },
    });

    // System chat message
    const chatRoom = await db.chatRoom.findUnique({ where: { ticketId } });
    if (chatRoom) {
      const amount = parseFloat(metadata.amount || '0');
      await db.chatMessage.create({
        data: {
          roomId: chatRoom.id,
          senderId: metadata.clientId,
          content: `✅ Pago confirmado — $${amount.toLocaleString('es-CO')} retenidos en custodia. El profesional debe escanear el código QR al completar el servicio.`,
          messageType: 'SYSTEM',
        },
      });
    }

    // Update ticket status to IN_PROGRESS
    await db.serviceTicket.update({
      where: { id: ticketId },
      data: { status: 'IN_PROGRESS' },
    });

    // Notify freelancer
    await db.notification.create({
      data: {
        userId: metadata.freelancerId,
        type: 'BID_ACCEPTED',
        title: '¡Pago en custodia!',
        message: `El cliente ha pagado. Los fondos están retenidos. Escanea el código QR al completar el servicio.`,
        data: JSON.stringify({ ticketId, bidId, amount: metadata.amount }),
      },
    });

    console.log(`[Stripe:Webhook] Escrow HELD for ticket ${ticketId}`);
  }
}

/**
 * Handle payment_intent.payment_failed
 */
async function handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
  console.log(`[Stripe:Webhook] Payment failed: ${paymentIntent.id}`);

  await db.payment.updateMany({
    where: { stripePaymentIntentId: paymentIntent.id },
    data: { status: 'FAILED' },
  });

  // If escrow, revert to PENDING
  const metadata = paymentIntent.metadata || {};
  if (metadata.flow === 'ESCROW_HOLD' && metadata.ticketId && metadata.bidId) {
    const escrow = await db.escrowTransaction.findFirst({
      where: { ticketId: metadata.ticketId, bidId: metadata.bidId },
    });
    if (escrow && escrow.status === 'HELD') {
      await db.escrowTransaction.update({
        where: { id: escrow.id },
        data: { status: 'PENDING', heldAt: null },
      });
    }
  }
}

/**
 * Handle charge.refunded
 */
async function handleRefund(charge: Stripe.Charge) {
  console.log(`[Stripe:Webhook] Charge refunded: ${charge.id}`);

  const paymentIntentId = charge.payment_intent as string;
  if (!paymentIntentId) return;

  await db.payment.updateMany({
    where: { stripePaymentIntentId: paymentIntentId },
    data: { status: 'CANCELED' },
  });
}
