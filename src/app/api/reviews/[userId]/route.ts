import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * GET /api/reviews/[userId] — Public reviews for a freelancer
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;

    // Verify user is a freelancer
    const freelancer = await db.user.findUnique({
      where: { id: userId, role: "FREELANCE" },
      select: { id: true, name: true, avatarUrl: true },
    });

    if (!freelancer) {
      return NextResponse.json(
        { success: false, error: "Freelancer no encontrado." },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");

    const [reviews, total] = await Promise.all([
      db.review.findMany({
        where: { revieweeId: userId },
        include: {
          reviewer: { select: { id: true, name: true, avatarUrl: true } },
          ticket: { select: { id: true, title: true, category: true, completedAt: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.review.count({ where: { revieweeId: userId } }),
    ]);

    // Calculate average
    const avgResult = await db.review.aggregate({
      where: { revieweeId: userId },
      _avg: { rating: true },
    });

    return NextResponse.json({
      success: true,
      data: {
        freelancer,
        reviews,
        meta: {
          averageRating: Math.round((avgResult._avg.rating || 0) * 10) / 10,
          totalReviews: total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("[Reviews:List] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
