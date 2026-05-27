import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";
import { z } from "zod";

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

/**
 * POST /api/tickets/[id]/review
 * Submit a review using the Review model.
 * Requires: CLIENT or CORPORATE role + JWT auth + ticket ownership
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
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = (parsed.error as any).errors?.[0];
      return NextResponse.json(
        { success: false, error: firstError?.message || "Datos de reseña inválidos." },
        { status: 400 }
      );
    }

    const { rating, comment } = parsed.data;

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
      return NextResponse.json({ success: false, error: "Solo el creador del ticket puede dejar una reseña." }, { status: 403 });
    }
    if (ticket.status !== "COMPLETED") {
      return NextResponse.json({ success: false, error: "Solo puedes reseñar servicios completados." }, { status: 400 });
    }
    if (!ticket.awardedBid) {
      return NextResponse.json({ success: false, error: "Este ticket no tiene un freelancer asignado." }, { status: 400 });
    }

    const freelancerId = ticket.awardedBid.freelancerId;

    // Check for existing review (using Review model)
    const existingReview = await db.review.findUnique({
      where: { ticketId_reviewerId: { ticketId, reviewerId: clientId } },
    });
    if (existingReview) {
      return NextResponse.json({ success: false, error: "Ya has dejado una reseña para este servicio." }, { status: 409 });
    }

    // ATOMIC: Create review + update rating + notify
    const review = await db.$transaction(async (tx) => {
      const profile = ticket.awardedBid!.freelancerProfile;

      // Update freelancer average rating
      if (profile) {
        const totalReviews = profile.totalReviews + 1;
        const currentTotal = profile.rating * profile.totalReviews;
        const newAverage = (currentTotal + rating) / totalReviews;

        await tx.freelancerProfile.update({
          where: { userId: freelancerId },
          data: {
            rating: Math.round(newAverage * 10) / 10,
            totalReviews,
          },
        });
      }

      // Create Review record
      const newReview = await tx.review.create({
        data: {
          ticketId,
          bidId: ticket.awardedBid!.id,
          reviewerId: clientId,
          revieweeId: freelancerId,
          rating,
          comment: comment || null,
        },
        include: {
          reviewer: { select: { id: true, name: true, avatarUrl: true } },
          ticket: { select: { id: true, title: true } },
        },
      });

      // Notify freelancer
      await tx.notification.create({
        data: {
          userId: freelancerId,
          type: "REVIEW_RECEIVED",
          title: `${rating} ⭐ Nueva reseña`,
          message: comment || `Calificación de ${rating} estrellas por "${ticket.title}".`,
          data: JSON.stringify({ ticketId, reviewId: newReview.id, rating, comment: comment || null }),
        },
      });

      // Notify client
      await tx.notification.create({
        data: {
          userId: clientId,
          type: "REVIEW_SUBMITTED",
          title: "Reseña enviada",
          message: `Has calificado con ${rating} estrellas el servicio "${ticket.title}".`,
          data: JSON.stringify({ ticketId, rating, reviewId: newReview.id }),
        },
      });

      return newReview;
    });

    return NextResponse.json({
      success: true,
      data: { reviewId: review.id, ticketId, freelancerId, rating, comment: comment || null },
      message: `Reseña de ${rating} estrellas enviada. ¡Gracias por tu opinión!`,
    });
  } catch (error) {
    console.error("[Tickets:Review] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
