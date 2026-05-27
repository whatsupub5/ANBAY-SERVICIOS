import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { haversineDistanceKm } from "@/lib/geospatial";
import { verifyRecaptcha } from "@/app/api/recaptcha/verify/route";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";
import { validateBody, createBidSchema } from "@/schemas";

/**
 * POST /api/tickets/[id]/bids
 * Submit a bid — auth required, FREELANCE only, Zod validated, $transaction
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["FREELANCE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const { id: ticketId } = await params;
    const body = await request.json();
    const validation = validateBody(createBidSchema, body);
    if (!validation.ok) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    const freelancerId = auth.user.userId;
    const { amount, description, estimatedHours, estimatedDays, recaptchaToken } = validation.data;

    // reCAPTCHA
    if (recaptchaToken) {
      const captchaResult = await verifyRecaptcha(recaptchaToken, "BID_SUBMIT");
      if (!captchaResult.valid) {
        return NextResponse.json(
          { success: false, error: "Actividad sospechosa detectada.", data: { blocked: true } },
          { status: 403 }
        );
      }
    }

    // Check ticket + freelancer + wallet in a read-then-write pattern
    const ticket = await db.serviceTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) return NextResponse.json({ success: false, error: "Ticket no encontrado." }, { status: 404 });
    if (ticket.status !== "OPEN") return NextResponse.json({ success: false, error: "Este ticket ya no acepta cotizaciones." }, { status: 400 });
    if (ticket.currentBidCount >= ticket.maxBids) {
      return NextResponse.json({ success: false, error: `Máximo de ${ticket.maxBids} cotizaciones alcanzado.` }, { status: 400 });
    }

    const freelancer = await db.user.findUnique({
      where: { id: freelancerId },
      include: { freelancerProfile: true, wallet: true },
    });
    if (!freelancer || !freelancer.freelancerProfile?.isVerified) {
      return NextResponse.json({ success: false, error: "Debes completar verificación KYC para cotizar." }, { status: 403 });
    }
    if (!freelancer.wallet || freelancer.wallet.balance < 1) {
      return NextResponse.json({ success: false, error: "Saldo insuficiente. Necesitas al menos 1 crédito." }, { status: 402 });
    }

    const existingBid = await db.bid.findFirst({ where: { ticketId, freelancerId } });
    if (existingBid) return NextResponse.json({ success: false, error: "Ya enviaste una cotización para este ticket." }, { status: 409 });

    // ATOMIC: Create bid + update ticket + debit credit in $transaction
    const result = await db.$transaction(async (tx) => {
      const bid = await tx.bid.create({
        data: {
          ticketId, freelancerId,
          freelancerProfileId: freelancer.freelancerProfile!.id,
          amount, description,
          estimatedHours: estimatedHours ?? null,
          estimatedDays: estimatedDays ?? null,
        },
        include: {
          freelancer: { select: { id: true, name: true, avatarUrl: true, locationName: true } },
          freelancerProfile: { select: { rating: true, totalJobs: true, totalReviews: true, skills: true, headline: true, latitude: true, longitude: true } },
        },
      });

      const newBidCount = ticket.currentBidCount + 1;
      await tx.serviceTicket.update({
        where: { id: ticketId },
        data: {
          currentBidCount: newBidCount,
          ...(newBidCount >= ticket.maxBids ? { status: "BIDDING_CLOSED" } : {}),
        },
      });

      await tx.creditTransaction.create({
        data: {
          walletId: freelancer.wallet!.id,
          type: "BID_PLACED", amount: -1,
          description: `Cotización por ticket: ${ticket.title}`,
          referenceId: bid.id,
        },
      });

      await tx.wallet.update({
        where: { userId: freelancerId },
        data: { balance: { decrement: 1 }, totalSpent: { increment: 1 } },
      });

      return { bid, newBidCount };
    });

    const { bid, newBidCount } = result;
    const fp = bid.freelancerProfile;
    const distance = fp?.latitude && fp?.longitude
      ? Math.round(haversineDistanceKm(ticket.latitude, ticket.longitude, fp.latitude, fp.longitude) * 10) / 10
      : null;
    const biddingClosed = newBidCount >= ticket.maxBids;

    return NextResponse.json({
      success: true,
      data: { ...bid, distance },
      message: biddingClosed
        ? `Cotización enviada. Ticket cerrado con ${newBidCount}/${ticket.maxBids}.`
        : `Cotización enviada (${newBidCount}/${ticket.maxBids}). 1 crédito descontado.`,
      meta: { biddingClosed, newBidCount, maxBids: ticket.maxBids },
    }, { status: 201 });
  } catch (error) {
    console.error("[Bids:Submit] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
