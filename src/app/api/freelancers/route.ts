import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { FreelancerProfile, ApiResponse, User } from "@/types/marketplace";

/**
 * GET /api/freelancers?verified=true&available=true&limit=20
 *
 * List all freelancer profiles with user data, sorted by rating desc.
 * Supports optional filters:
 *   - verified: "true" | "false"
 *   - available: "true" (filters by availability = "AVAILABLE")
 *   - limit: number (default 20)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const verifiedParam = searchParams.get("verified");
    const availableParam = searchParams.get("available");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);

    // Build where clause from optional filters
    const where: Record<string, unknown> = {};

    if (verifiedParam === "true") {
      where.isVerified = true;
    } else if (verifiedParam === "false") {
      where.isVerified = false;
    }

    if (availableParam === "true") {
      where.availability = "AVAILABLE";
    }

    const freelancers = await db.freelancerProfile.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            locationName: true,
          },
        },
      },
      orderBy: { rating: "desc" },
      take: limit,
    });

    // Map to frontend-friendly shape with parsed skills
    interface FreelancerWithUser extends FreelancerProfile {
      user: User;
    }

    const mapped = freelancers.map((f) => ({
      ...f,
      skills: JSON.parse(f.skills || "[]"),
      user: f.user!,
    }));

    const response: ApiResponse<typeof mapped> = {
      success: true,
      data: mapped,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[Freelancers:List] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
