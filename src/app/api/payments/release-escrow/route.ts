import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStripe } from '@/lib/stripe';
import { requireAuthAsync, requireRole } from '@/lib/auth-guard';

/**
 * POST /api/payments/release-escrow
 *
 * Flujo C — Liberación de Custodia (Eje 3: Licitación)
 *
 * Body: { ticketId }
 * Requires: FREELANCE role + JWT auth
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["FREELANCE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const freelancerId = auth.user.userId;

    const body = await request.json();
    const { ticketId } = body;

    // ── Validation ──
    if (!ticketId) {
      return NextResponse.json(
        { success: false, error: 'Ticket ID es obligatorio.' },
        { status: 400 }
      );
    }

    // ── Verify ticket ──
    const ticket = await db.serviceTicket.findUnique({
      where: { id: ticketId },
      include: {
        awardedBid: {
          include: { freelancer: true, freelancerProfile: true },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ success: false, error: 'Ticket no encontrado.' }, { status: 404 });
    }

    if (ticket.status !== 'AWARDED' && ticket.status !== 'IN_PROGRESS') {
      return NextResponse.json(
        { success: false, error: `No se puede liberar la custodia de un ticket en estado ${ticket.status}.` },
        { status: 400 }
      );
    }

    if (!ticket.awardedBid || ticket.awardedBid.freelancerId !== freelancerId) {
      return NextResponse.json({ success: false, error: 'No tienes permiso para liberar esta custodia.' }, { status: 403 });
    }

    const bid = ticket.awardedBid;
    const amount = bid.amount;

    // ── Find the escrow transaction ──
    const escrow = await db.escrowTransaction.findFirst({
      where: { ticketId, bidId: bid.id },
    });

    if (!escrow) {
      return NextResponse.json({ success: false, error: 'No se encontró la transacción de custodia para este ticket.' }, { status: 404 });
    }

    if (escrow.status !== 'HELD' && escrow.status !== 'PENDING') {
      return NextResponse.json({ success: false, error: `La custodia ya fue procesada (estado: ${escrow.status}).` }, { status: 400 });
    }

    // ── Find payment ──
    const payment = await db.payment.findFirst({
      where: { ticketId, bidId: bid.id, flow: 'ESCROW_HOLD', status: 'PROCESSING' },
    });

    // ── Capture the PaymentIntent via Stripe ──
    if (payment?.stripePaymentIntentId) {
      try {
        const stripe = getStripe();
        await stripe.paymentIntents.capture(payment.stripePaymentIntentId);
        console.log(`[Payments:ReleaseEscrow] PaymentIntent ${payment.stripePaymentIntentId} captured.`);
      } catch (captureError: unknown) {
        const err = captureError as { type?: string; message?: string };
        console.error(`[Payments:ReleaseEscrow] Failed to capture PaymentIntent:`, err.message);
        if (err.type !== 'invalid_request_error' || !err.message?.includes('already captured')) {
          return NextResponse.json(
            { success: false, error: 'Error al procesar la liberación del pago en la pasarela.' },
            { status: 502 }
          );
        }
      }
    }

    // ── ATOMIC: Release escrow + credit wallet + update stats + notifications ──
    const result = await db.$transaction(async (tx) => {
      // Update ticket to COMPLETED
      await tx.serviceTicket.update({
        where: { id: ticketId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      // Release escrow
      await tx.escrowTransaction.update({
        where: { id: escrow.id },
        data: { status: 'RELEASED', releasedAt: new Date() },
      });

      // Credit the freelancer's wallet
      let newBalance = 0;
      const freelancerWallet = await tx.wallet.findUnique({ where: { userId: freelancerId } });

      if (freelancerWallet) {
        const updated = await tx.wallet.update({
          where: { userId: freelancerId },
          data: {
            balance: { increment: amount },
            totalEarned: { increment: amount },
          },
        });
        newBalance = updated.balance;

        await tx.creditTransaction.create({
          data: {
            walletId: freelancerWallet.id,
            type: 'SERVICE_PAYMENT',
            amount,
            description: `Pago por servicio completado: ${ticket.title}`,
            referenceId: ticketId,
          },
        });
      }

      // Bonus: return 1 credit to freelancer
      if (freelancerWallet) {
        await tx.wallet.update({
          where: { userId: freelancerId },
          data: { balance: { increment: 1 } },
        });
        await tx.creditTransaction.create({
          data: {
            walletId: freelancerWallet.id,
            type: 'BONUS',
            amount: 1,
            description: `Bonificación por servicio completado: ${ticket.title}`,
            referenceId: ticketId,
          },
        });
      }

      // Update Payment record
      if (payment) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: 'SUCCEEDED' },
        });

        await tx.payment.create({
          data: {
            userId: freelancerId,
            stripePaymentIntentId: `${payment.stripePaymentIntentId}_release`,
            amount,
            currency: 'cop',
            status: 'SUCCEEDED',
            flow: 'ESCROW_RELEASE',
            walletId: freelancerWallet?.id,
            ticketId,
            bidId: bid.id,
            metadata: JSON.stringify({ sourcePaymentId: payment.id }),
          },
        });
      }

      // Update freelancer stats
      if (bid.freelancerProfile) {
        await tx.freelancerProfile.update({
          where: { userId: freelancerId },
          data: { totalJobs: { increment: 1 } },
        });
      }

      // Notify freelancer
      await tx.notification.create({
        data: {
          userId: freelancerId,
          type: 'PAYMENT_RECEIVED',
          title: '¡Custodia liberada!',
          message: `Has recibido $${amount.toLocaleString('es-CO')} por: ${ticket.title}. +1 crédito de bonificación.`,
          data: JSON.stringify({ ticketId, amount, bidId: bid.id, trigger: 'QR_SCAN' }),
        },
      });

      // Notify client
      await tx.notification.create({
        data: {
          userId: ticket.clientId,
          type: 'PAYMENT_RECEIVED',
          title: 'Servicio completado',
          message: `El técnico ha escaneado tu código QR. El pago de $${amount.toLocaleString('es-CO')} ha sido liberado.`,
          data: JSON.stringify({ ticketId, amount, trigger: 'QR_SCAN' }),
        },
      });

      // System chat message
      const chatRoom = await tx.chatRoom.findUnique({ where: { ticketId } });
      if (chatRoom) {
        await tx.chatMessage.create({
          data: {
            roomId: chatRoom.id,
            senderId: freelancerId,
            content: `🔒 Custodia liberada — $${amount.toLocaleString('es-CO')} transferidos al profesional. Servicio completado.`,
            messageType: 'SYSTEM',
          },
        });
      }

      return { newBalance };
    });

    return NextResponse.json({
      success: true,
      data: {
        released: true,
        amount,
        newBalance: result.newBalance,
        bonusCredits: 1,
        ticketStatus: 'COMPLETED',
      },
      message: `Custodia liberada. $${amount.toLocaleString('es-CO')} transferidos al profesional + 1 crédito de bonificación.`,
    });
  } catch (error) {
    console.error('[Payments:ReleaseEscrow] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor al liberar la custodia.' },
      { status: 500 }
    );
  }
}
