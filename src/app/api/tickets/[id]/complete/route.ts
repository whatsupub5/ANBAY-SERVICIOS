import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";

/**
 * POST /api/tickets/[id]/complete
 * Complete a service ticket and release escrow payment.
 * Requires: CLIENT or CORPORATE role + JWT auth + ownership
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["CLIENT", "CORPORATE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const clientId = auth.user.userId;
    const { id: ticketId } = await params;

    // Get ticket with awarded bid
    const ticket = await db.serviceTicket.findUnique({
      where: { id: ticketId },
      include: {
        awardedBid: {
          include: { freelancer: true, freelancerProfile: true },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ success: false, error: "Ticket no encontrado." }, { status: 404 });
    }

    if (ticket.clientId !== clientId) {
      return NextResponse.json({ success: false, error: "Solo el creador del ticket puede completar el servicio." }, { status: 403 });
    }

    if (!["AWARDED", "IN_PROGRESS"].includes(ticket.status)) {
      return NextResponse.json({ success: false, error: `No se puede completar un ticket en estado ${ticket.status}.` }, { status: 400 });
    }

    if (!ticket.awardedBid) {
      return NextResponse.json({ success: false, error: "Este ticket no tiene una cotización aceptada." }, { status: 400 });
    }

    const bid = ticket.awardedBid;
    const freelancerId = bid.freelancerId;
    const amount = bid.amount;

    // ATOMIC: Complete ticket + release escrow + credit wallet + stats + notification
    await db.$transaction(async (tx) => {
      // 1. Update ticket to COMPLETED
      await tx.serviceTicket.update({
        where: { id: ticketId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });

      // 2. Release escrow
      const escrow = await tx.escrowTransaction.findFirst({
        where: { ticketId, bidId: bid.id },
      });
      if (escrow) {
        await tx.escrowTransaction.update({
          where: { id: escrow.id },
          data: { status: "RELEASED", releasedAt: new Date() },
        });
      }

      // 3. Pay the freelancer
      const freelancerWallet = await tx.wallet.findUnique({ where: { userId: freelancerId } });
      if (freelancerWallet) {
        await tx.wallet.update({
          where: { userId: freelancerId },
          data: { balance: { increment: amount }, totalEarned: { increment: amount } },
        });
        await tx.creditTransaction.create({
          data: {
            walletId: freelancerWallet.id,
            type: "SERVICE_PAYMENT",
            amount,
            description: `Pago por servicio completado: ${ticket.title}`,
            referenceId: ticketId,
          },
        });
      }

      // 4. Bonus: return 1 credit
      if (freelancerWallet) {
        await tx.wallet.update({
          where: { userId: freelancerId },
          data: { balance: { increment: 1 } },
        });
        await tx.creditTransaction.create({
          data: {
            walletId: freelancerWallet.id,
            type: "BONUS",
            amount: 1,
            description: `Bonificación por servicio completado: ${ticket.title}`,
            referenceId: ticketId,
          },
        });
      }

      // 5. Update freelancer stats
      if (bid.freelancerProfile) {
        await tx.freelancerProfile.update({
          where: { userId: freelancerId },
          data: { totalJobs: { increment: 1 } },
        });
      }

      // 6. Notification for freelancer
      await tx.notification.create({
        data: {
          userId: freelancerId,
          type: "PAYMENT_RECEIVED",
          title: "¡Servicio completado!",
          message: `Has recibido $${amount.toLocaleString()} por: ${ticket.title}. +1 crédito de bonificación.`,
          data: JSON.stringify({ ticketId, amount, bidId: bid.id }),
        },
      });
    });

    return NextResponse.json({
      success: true,
      data: {
        ticket: { id: ticketId, status: "COMPLETED", completedAt: new Date().toISOString() },
        payment: { amount, freelancerId, escrowReleased: true },
        bonus: { credits: 1, reason: "Servicio completado exitosamente" },
      },
      message: `Servicio completado. $${amount.toLocaleString()} pagados al freelancer + 1 crédito de bonificación.`,
    });
  } catch (error) {
    console.error("[Tickets:Complete] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
