import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";

// ============================================================================
// ANBAY Servicios — Jobs (Eje 2) — List Applications (Corporate Owner)
// ============================================================================

/**
 * GET /api/jobs/[id]/applications — List applications (CORPORATE owner only)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["CORPORATE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const corporateId = auth.user.userId;
    const { id: jobId } = await params;

    // Verify ownership
    const job = await db.jobPosting.findUnique({
      where: { id: jobId, corporateId },
    });
    if (!job) {
      return NextResponse.json(
        {
          success: false,
          error: "Vacante no encontrada o no tienes permisos.",
        },
        { status: 404 }
      );
    }

    const applications = await db.jobApplication.findMany({
      where: { jobPostingId: jobId },
      include: {
        freelancer: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            locationName: true,
            createdAt: true,
            freelancerProfile: {
              select: {
                headline: true,
                rating: true,
                totalJobs: true,
                skills: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = applications.map((app) => ({
      ...app,
      freelancer: app.freelancer.freelancerProfile
        ? {
            ...app.freelancer,
            skills: JSON.parse(app.freelancer.freelancerProfile.skills || "[]"),
          }
        : app.freelancer,
    }));

    return NextResponse.json({
      success: true,
      data: { applications: formatted, total: formatted.length },
    });
  } catch (error) {
    console.error("[Jobs:Applications] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
