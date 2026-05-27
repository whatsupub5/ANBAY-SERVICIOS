import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";

/**
 * POST /api/tickets/[id]/accept
 * Accept a bid — auth required (CLIENT only), $transaction
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const { id: ticketId } = await params;
    const { bidId } = await request.json();

    if (!bidId) {
      return NextResponse.json({ success: false, error: "Bid ID es obligatorio." }, { status: 400 });
    }

    // Verify ticket ownership (auth.user.userId must be the client)
    const ticket = await db.serviceTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) return NextResponse.json({ success: false, error: "Ticket no encontrado." }, { status: 404 });

    const roleCheck = requireRole(auth.user, ["CLIENT", "CORPORATE"]);
    if (!roleCheck.ok) return roleCheck.response;

    if (ticket.clientId !== auth.user.userId) {
      return NextResponse.json({ success: false, error: "Solo el creador del ticket puede aceptar cotizaciones." }, { status: 403 });
    }
    if (!["OPEN", "BIDDING_CLOSED"].includes(ticket.status)) {
      return NextResponse.json({ success: false, error: "Este ticket no permite aceptar cotizaciones." }, { status: 400 });
    }

    // Verify bid belongs to this ticket
    const bid = await db.bid.findFirst({
      where: { id: bidId, ticketId },
      include: { freelancer: true },
    });
    if (!bid) return NextResponse.json({ success: false, error: "Cotización no encontrada." }, { status: 404 });

    // ATOMIC: Accept bid + reject others + update ticket + create escrow + chat room
    const result = await db.$transaction(async (tx) => {
      // Accept the selected bid
      await tx.bid.update({
        where: { id: bidId },
        data: { status: "ACCEPTED", reviewedAt: new Date() },
      });

      // Reject all other bids
      await tx.bid.updateMany({
        where: { ticketId, id: { not: bidId } },
        data: { status: "REJECTED", reviewedAt: new Date() },
      });

      // Update ticket
      await tx.serviceTicket.update({
        where: { id: ticketId },
        data: { status: "AWARDED", awardedBidId: bidId },
      });

      // Create escrow transaction
      const freelancerWallet = await tx.wallet.findUnique({ where: { userId: bid.freelancerId } });
      let escrow: any = null;
      if (freelancerWallet) {
        escrow = await tx.escrowTransaction.create({
          data: {
            walletId: freelancerWallet.id, ticketId, bidId,
            amount: bid.amount, status: "HELD", heldAt: new Date(),
          },
        });
      }

      // Create chat room
      const chatRoom = await tx.chatRoom.create({ data: { ticketId } });
      await tx.chatRoomMember.createMany({
        data: [
          { roomId: chatRoom.id, userId: auth.user.userId },
          { roomId: chatRoom.id, userId: bid.freelancerId },
        ],
      });
      await tx.chatMessage.create({
        data: {
          roomId: chatRoom.id, senderId: auth.user.userId,
          content: `Cotización aceptada por $${bid.amount.toLocaleString()}. Chat habilitado.`,
          messageType: "SYSTEM",
        },
      });

      return { escrow, chatRoom };
    });

    return NextResponse.json({
      success: true,
      data: {
        ticket: { id: ticketId, status: "AWARDED" },
        bid: { id: bidId, status: "ACCEPTED", amount: bid.amount },
        chatRoom: { id: result.chatRoom.id },
        escrow: { amount: bid.amount, status: "HELD" },
      },
      message: `Cotización aceptada. Chat habilitado. $${bid.amount.toLocaleString()} en escrow.`,
    });
  } catch (error) {
    console.error("[Bids:Accept] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
