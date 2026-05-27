import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStripe, copToCents, STRIPE_APP_URL } from '@/lib/stripe';
import { verifyRecaptcha } from '@/app/api/recaptcha/verify/route';
import { requireAuthAsync, requireRole } from '@/lib/auth-guard';

/**
 * POST /api/payments/hold-escrow
 *
 * Flujo B — Retención de Fondos en Custodia (Escrow — Eje 3: Licitación)
 *
 * Body: { ticketId, bidId, recaptchaToken }
 * Requires: CLIENT or CORPORATE role + JWT auth
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["CLIENT", "CORPORATE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const clientId = auth.user.userId;

    const body = await request.json();
    const { ticketId, bidId, recaptchaToken } = body;

    // ── reCAPTCHA verification ──
    if (recaptchaToken) {
      const captchaResult = await verifyRecaptcha(recaptchaToken, 'HOLD_ESCROW');
      if (!captchaResult.valid) {
        return NextResponse.json(
          { success: false, error: 'Actividad sospechosa detectada. Intenta de nuevo.', data: { blocked: true } },
          { status: 403 }
        );
      }
    }

    // ── Validation ──
    if (!ticketId || !bidId) {
      return NextResponse.json(
        { success: false, error: 'Datos de custodia inválidos. Se requiere ticketId y bidId.' },
        { status: 400 }
      );
    }

    // ── Verify ticket ownership ──
    const ticket = await db.serviceTicket.findUnique({
      where: { id: ticketId },
      include: { awardedBid: true },
    });

    if (!ticket) {
      return NextResponse.json({ success: false, error: 'Ticket no encontrado.' }, { status: 404 });
    }

    if (ticket.clientId !== clientId) {
      return NextResponse.json({ success: false, error: 'Solo el creador del ticket puede procesar el pago.' }, { status: 403 });
    }

    if (!['OPEN', 'BIDDING_CLOSED'].includes(ticket.status)) {
      return NextResponse.json({ success: false, error: 'Este ticket no permite aceptar cotizaciones en este momento.' }, { status: 400 });
    }

    // ── Verify bid ──
    const bid = await db.bid.findFirst({
      where: { id: bidId, ticketId },
      include: { freelancer: true, freelancerProfile: true },
    });

    if (!bid) {
      return NextResponse.json({ success: false, error: 'Cotización no encontrada.' }, { status: 404 });
    }

    if (bid.status !== 'PENDING') {
      return NextResponse.json({ success: false, error: 'Esta cotización ya fue procesada.' }, { status: 400 });
    }

    // ── Create Stripe Checkout Session with manual capture ──
    const stripe = getStripe();

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      payment_intent_data: {
        capture_method: 'manual',
        metadata: {
          flow: 'ESCROW_HOLD',
          ticketId,
          bidId,
          clientId,
          freelancerId: bid.freelancerId,
          amount: String(bid.amount),
        },
      },
      line_items: [
        {
          price_data: {
            currency: 'cop',
            unit_amount: copToCents(bid.amount),
            product_data: {
              name: `Servicio: ${ticket.title}`,
              description: `Pago en custodia — ANBAY Escrow`,
              images: [],
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        flow: 'ESCROW_HOLD',
        ticketId,
        bidId,
        clientId,
        freelancerId: bid.freelancerId,
        amount: String(bid.amount),
      },
      success_url: `${STRIPE_APP_URL}/?payment=escrow_success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${STRIPE_APP_URL}/?payment=escrow_cancelled`,
      locale: 'es',
    });

    // ── ATOMIC: Accept bid + reject others + update ticket + create records ──
    const result = await db.$transaction(async (tx) => {
      // Accept the bid
      await tx.bid.update({
        where: { id: bidId },
        data: { status: 'ACCEPTED', reviewedAt: new Date() },
      });

      // Reject all other bids
      await tx.bid.updateMany({
        where: { ticketId, id: { not: bidId } },
        data: { status: 'REJECTED', reviewedAt: new Date() },
      });

      // Update ticket status
      await tx.serviceTicket.update({
        where: { id: ticketId },
        data: { status: 'AWARDED', awardedBidId: bidId },
      });

      // Create Payment record
      const payment = await tx.payment.create({
        data: {
          userId: clientId,
          stripePaymentIntentId: session.payment_intent as string,
          stripeCheckoutSessionId: session.id,
          amount: bid.amount,
          currency: 'cop',
          status: 'PENDING',
          flow: 'ESCROW_HOLD',
          ticketId,
          bidId,
          metadata: JSON.stringify({
            ticketTitle: ticket.title,
            freelancerName: bid.freelancer.name,
            captureMethod: 'manual',
          }),
        },
      });

      // Create pending EscrowTransaction
      let escrow: any = null;
      const freelancerWallet = await tx.wallet.findUnique({ where: { userId: bid.freelancerId } });
      if (freelancerWallet) {
        escrow = await tx.escrowTransaction.create({
          data: {
            walletId: freelancerWallet.id,
            ticketId,
            bidId,
            amount: bid.amount,
            status: 'PENDING',
          },
        });
      }

      // Create chat room
      const chatRoom = await tx.chatRoom.create({ data: { ticketId } });
      await tx.chatRoomMember.createMany({
        data: [
          { roomId: chatRoom.id, userId: clientId },
          { roomId: chatRoom.id, userId: bid.freelancerId },
        ],
      });
      await tx.chatMessage.create({
        data: {
          roomId: chatRoom.id,
          senderId: clientId,
          content: `Cotización aceptada por $${bid.amount.toLocaleString('es-CO')}. Pago pendiente de confirmación — los fondos se retendrán en custodia.`,
          messageType: 'SYSTEM',
        },
      });

      return { payment, escrow, chatRoom };
    });

    return NextResponse.json({
      success: true,
      data: {
        checkoutUrl: session.url,
        sessionId: session.id,
        escrowAmount: bid.amount,
      },
      message: `Cotización aceptada. Completa el pago para retener $${bid.amount.toLocaleString('es-CO')} en custodia.`,
    });
  } catch (error: unknown) {
    console.error('[Payments:HoldEscrow] Error:', error);

    const stripeError = error as { type?: string; message?: string };
    if (stripeError.type === 'StripeAuthenticationError') {
      return NextResponse.json(
        { success: false, error: 'Error de autenticación con la pasarela de pagos.' },
        { status: 502 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Error interno del servidor al procesar la custodia.' },
      { status: 500 }
    );
  }
}
