import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { haversineDistanceKm } from "@/lib/geospatial";
import { requireAuthAsync } from "@/lib/auth-guard";

/**
 * GET /api/tickets/[id]
 * Get a single service ticket with all its bids and distances.
 * Requires JWT authentication (exposes private user data).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const { id } = await params;

    const ticket = await db.serviceTicket.findUnique({
      where: { id },
      include: {
        client: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            phone: true,
            locationName: true,
          },
        },
        bids: {
          include: {
            freelancer: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
                locationName: true,
              },
            },
            freelancerProfile: {
              select: {
                rating: true,
                totalJobs: true,
                totalReviews: true,
                skills: true,
                headline: true,
                hourlyRate: true,
                latitude: true,
                longitude: true,
              },
            },
          },
          orderBy: { submittedAt: "asc" },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json(
        { success: false, error: "Ticket no encontrado." },
        { status: 404 }
      );
    }

    // Calculate distances for each bid
    const bidsWithDistance = ticket.bids.map((bid) => {
      const fp = bid.freelancerProfile;
      if (fp?.latitude && fp?.longitude) {
        return {
          ...bid,
          distance:
            Math.round(
              haversineDistanceKm(
                ticket.latitude,
                ticket.longitude,
                fp.latitude,
                fp.longitude
              ) * 10
            ) / 10,
        };
      }
      return { ...bid, distance: null };
    });

    return NextResponse.json({
      success: true,
      data: {
        ...ticket,
        bids: bidsWithDistance,
      },
    });
  } catch (error) {
    console.error("[Tickets:Get] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
