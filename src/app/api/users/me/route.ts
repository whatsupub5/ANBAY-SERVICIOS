import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync } from "@/lib/auth-guard";
import { z } from "zod";

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().max(20).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  locationName: z.string().max(200).optional(),
  avatarUrl: z.string().url().optional(),
});

/**
 * GET /api/users/me — Current user profile with all relations
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        avatarUrl: true,
        role: true,
        isVerified: true,
        isActive: true,
        latitude: true,
        longitude: true,
        locationName: true,
        createdAt: true,
        kyc: { select: { status: true, biometricMatch: true, rejectionReason: true } },
        freelancerProfile: {
          select: {
            id: true, headline: true, bio: true, skills: true, hourlyRate: true,
            rating: true, totalReviews: true, totalJobs: true, availability: true,
            isVerified: true, serviceRadius: true,
          },
        },
        corporateProfile: {
          select: { id: true, companyName: true, industry: true, companySize: true, isVerified: true, logoUrl: true },
        },
        wallet: { select: { id: true, balance: true, totalEarned: true, totalSpent: true } },
        _count: {
          select: {
            serviceTickets: true,
            bids: true,
            reviewsGiven: true,
            reviewsReceived: true,
            jobPostings: true,
            jobApplications: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: "Usuario no encontrado." }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    console.error("[Users:Me] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}

/**
 * PATCH /api/users/me — Update user profile
 */
export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = (parsed.error as any).errors?.[0];
      return NextResponse.json({ success: false, error: firstError?.message || "Datos inválidos." }, { status: 400 });
    }

    const user = await db.user.update({
      where: { id: userId },
      data: parsed.data,
      select: { id: true, email: true, name: true, phone: true, avatarUrl: true, role: true, latitude: true, longitude: true, locationName: true },
    });

    return NextResponse.json({ success: true, data: user, message: "Perfil actualizado." });
  } catch (error) {
    console.error("[Users:Update] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
