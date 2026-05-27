import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * GET /api/freelancers/[id]
 * Public freelancer profile detail with reviews and stats.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: userId } = await params;

    const freelancer = await db.user.findUnique({
      where: { id: userId, role: "FREELANCE" },
      include: {
        freelancerProfile: true,
        kyc: { select: { status: true } },
        _count: {
          select: { reviewsReceived: true },
        },
      },
    });

    if (!freelancer || !freelancer.freelancerProfile) {
      return NextResponse.json({ success: false, error: "Freelancer no encontrado." }, { status: 404 });
    }

    // Get recent reviews
    const reviews = await db.review.findMany({
      where: { revieweeId: userId },
      include: {
        reviewer: { select: { id: true, name: true, avatarUrl: true } },
        ticket: { select: { id: true, title: true, category: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    const profile = freelancer.freelancerProfile;
    const skills: string[] = JSON.parse(profile.skills || "[]");

    return NextResponse.json({
      success: true,
      data: {
        id: freelancer.id,
        name: freelancer.name,
        avatarUrl: freelancer.avatarUrl,
        locationName: freelancer.locationName,
        latitude: profile.latitude,
        longitude: profile.longitude,
        isVerified: freelancer.kyc?.status === "APPROVED",
        headline: profile.headline,
        bio: profile.bio,
        skills,
        hourlyRate: profile.hourlyRate,
        rating: profile.rating,
        totalReviews: profile.totalReviews,
        totalJobs: profile.totalJobs,
        availability: profile.availability,
        serviceRadius: profile.serviceRadius,
        certifications: profile.certifications ? JSON.parse(profile.certifications) : [],
        reviews,
        stats: {
          reviewCount: freelancer._count.reviewsReceived,
        },
      },
    });
  } catch (error) {
    console.error("[Freelancers:GetById] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
