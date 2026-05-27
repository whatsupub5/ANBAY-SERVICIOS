import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";

/**
 * POST /api/tickets/[id]/cancel
 * Cancel a service ticket and refund credits to bidders.
 * Requires: CLIENT or CORPORATE role + JWT auth + ownership verification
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
    const body = await request.json();
    const { reason } = body;

    const ticket = await db.serviceTicket.findUnique({
      where: { id: ticketId },
      include: {
        bids: {
          include: {
            freelancer: { select: { id: true, wallet: { select: { id: true } } } },
          },
        },
        awardedBid: true,
      },
    });

    if (!ticket) {
      return NextResponse.json({ success: false, error: "Ticket no encontrado." }, { status: 404 });
    }

    if (ticket.clientId !== clientId) {
      return NextResponse.json({ success: false, error: "Solo el creador del ticket puede cancelarlo." }, { status: 403 });
    }

    if (!["OPEN", "BIDDING_CLOSED", "AWARDED"].includes(ticket.status)) {
      return NextResponse.json({ success: false, error: `No se puede cancelar un ticket en estado ${ticket.status}.` }, { status: 400 });
    }

    // If AWARDED, check time window (1 hour)
    if (ticket.status === "AWARDED" && ticket.awardedBid) {
      const awardTime = ticket.awardedBid.reviewedAt || ticket.updatedAt;
      const hoursSinceAward = (Date.now() - new Date(awardTime).getTime()) / (1000 * 60 * 60);
      if (hoursSinceAward > 1) {
        return NextResponse.json({ success: false, error: "Solo puedes cancelar un servicio adjudicado dentro de la primera hora. Contacta soporte." }, { status: 400 });
      }
    }

    // ATOMIC: Cancel + refund all bidders
    const result = await db.$transaction(async (tx) => {
      // Cancel the ticket
      await tx.serviceTicket.update({
        where: { id: ticketId },
        data: { status: "CANCELLED" },
      });

      // Refund 1 credit to each bidder (PENDING bids)
      const refunds: { freelancerId: string; amount: number }[] = [];

      for (const bid of ticket.bids) {
        // Mark all bids as rejected
        await tx.bid.update({
          where: { id: bid.id },
          data: { status: "REJECTED", reviewedAt: new Date() },
        });

        if (bid.status === "PENDING") {
          const wallet = bid.freelancer.wallet;
          if (wallet) {
            await tx.wallet.update({
              where: { id: wallet.id },
              data: { balance: { increment: 1 }, totalSpent: { decrement: 1 } },
            });
            await tx.creditTransaction.create({
              data: {
                walletId: wallet.id,
                type: "REFUND",
                amount: 1,
                description: `Reembolso por ticket cancelado: ${ticket.title}`,
                referenceId: ticketId,
              },
            });
            refunds.push({ freelancerId: bid.freelancerId, amount: 1 });
          }
        }
      }

      // If AWARDED, handle escrow refund
      let escrowRefunded = false;
      if (ticket.status === "AWARDED" && ticket.awardedBid) {
        const escrow = await tx.escrowTransaction.findFirst({
          where: { ticketId, bidId: ticket.awardedBid.id },
        });
        if (escrow) {
          await tx.escrowTransaction.update({
            where: { id: escrow.id },
            data: { status: "REFUNDED", releasedAt: new Date() },
          });
          escrowRefunded = true;
        }

        // Refund the awarded freelancer their bid credit
        const awardeeWallet = (ticket.awardedBid as any).freelancer?.wallet;
        if (awardeeWallet) {
          await tx.wallet.update({
            where: { id: awardeeWallet.id },
            data: { balance: { increment: 1 }, totalSpent: { decrement: 1 } },
          });
          await tx.creditTransaction.create({
            data: {
              walletId: awardeeWallet.id,
              type: "REFUND",
              amount: 1,
              description: `Reembolso crédito de cotización por cancelación: ${ticket.title}`,
              referenceId: ticketId,
            },
          });
        }
      }

      return { refunds, escrowRefunded };
    });

    return NextResponse.json({
      success: true,
      data: {
        ticket: { id: ticketId, status: "CANCELLED" },
        refunds: result.refunds,
        escrowRefunded: result.escrowRefunded,
        reason: reason || null,
      },
      message: `Ticket cancelado. ${result.refunds.length} crédito(s) reembolsado(s) a los freelancers.${result.escrowRefunded ? " Escrow liberado." : ""}`,
    });
  } catch (error) {
    console.error("[Tickets:Cancel] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
