import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";
import { z } from "zod";

const updateProfileSchema = z.object({
  headline: z.string().max(100).optional(),
  bio: z.string().max(1000).optional(),
  skills: z.array(z.string().max(50)).max(20).optional(),
  hourlyRate: z.number().min(0).max(1000000).optional(),
  serviceRadius: z.number().int().min(1).max(50).optional(),
});

/**
 * GET /api/freelancers/me — Own freelancer profile with stats
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["FREELANCE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const userId = auth.user.userId;

    const profile = await db.freelancerProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, email: true, name: true, phone: true, avatarUrl: true, locationName: true } },
      },
    });

    if (!profile) {
      return NextResponse.json({ success: false, error: "Perfil de freelancer no encontrado." }, { status: 404 });
    }

    const skills: string[] = JSON.parse(profile.skills || "[]");

    // Get stats
    const stats = await Promise.all([
      db.bid.count({ where: { freelancerId: userId, status: "ACCEPTED" } }),
      db.review.findMany({
        where: { revieweeId: userId },
        include: { ticket: { select: { id: true, title: true, category: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        ...profile,
        skills,
        user: profile.user,
        certifications: profile.certifications ? JSON.parse(profile.certifications) : [],
        stats: {
          acceptedBids: stats[0],
          recentReviews: stats[1],
        },
      },
    });
  } catch (error) {
    console.error("[Freelancers:Me] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}

/**
 * PATCH /api/freelancers/me — Edit own freelancer profile
 */
export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["FREELANCE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const userId = auth.user.userId;
    const body = await request.json();

    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = (parsed.error as any).errors?.[0];
      return NextResponse.json({ success: false, error: firstError?.message || "Datos inválidos." }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.headline !== undefined) data.headline = parsed.data.headline;
    if (parsed.data.bio !== undefined) data.bio = parsed.data.bio;
    if (parsed.data.hourlyRate !== undefined) data.hourlyRate = parsed.data.hourlyRate;
    if (parsed.data.serviceRadius !== undefined) data.serviceRadius = parsed.data.serviceRadius;
    if (parsed.data.skills !== undefined) data.skills = JSON.stringify(parsed.data.skills);

    const profile = await db.freelancerProfile.update({
      where: { userId },
      data,
    });

    const skills: string[] = JSON.parse(profile.skills || "[]");

    return NextResponse.json({
      success: true,
      data: { ...profile, skills },
      message: "Perfil de freelancer actualizado.",
    });
  } catch (error) {
    console.error("[Freelancers:UpdateMe] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
