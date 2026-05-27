import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";
import { z } from "zod";

// ============================================================================
// ANBAY Servicios — Jobs (Eje 2) — Freelancer Apply
// ============================================================================

const applySchema = z.object({
  coverLetter: z.string().max(2000).optional(),
});

/**
 * POST /api/jobs/[id]/apply — Freelancer applies to a job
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

    const freelancerId = auth.user.userId;
    const { id: jobId } = await params;

    const body = await request.json();
    const parsed = applySchema.safeParse(body);

    // Check job exists and is open
    const job = await db.jobPosting.findUnique({ where: { id: jobId } });
    if (!job) {
      return NextResponse.json(
        { success: false, error: "Vacante no encontrada." },
        { status: 404 }
      );
    }
    if (job.status !== "OPEN") {
      return NextResponse.json(
        { success: false, error: "Esta vacante ya no acepta postulaciones." },
        { status: 400 }
      );
    }
    if (job.currentApplicantCount >= job.maxApplicants) {
      return NextResponse.json(
        { success: false, error: "Se alcanzó el máximo de postulantes." },
        { status: 400 }
      );
    }

    // Check if already applied
    const existing = await db.jobApplication.findUnique({
      where: {
        jobPostingId_freelancerId: {
          jobPostingId: jobId,
          freelancerId,
        },
      },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "Ya postulaste a esta vacante." },
        { status: 409 }
      );
    }

    // Create application
    const application = await db.jobApplication.create({
      data: {
        jobPostingId: jobId,
        freelancerId,
        status: "SUBMITTED",
        coverLetter: parsed.success ? parsed.data.coverLetter : null,
      },
      include: {
        freelancer: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            freelancerProfile: {
              select: {
                headline: true,
                rating: true,
                skills: true,
              },
            },
          },
        },
      },
    });

    // Update applicant count
    await db.jobPosting.update({
      where: { id: jobId },
      data: { currentApplicantCount: { increment: 1 } },
    });

    // Notify corporate
    await db.notification.create({
      data: {
        userId: job.corporateId,
        type: "BID_RECEIVED",
        title: "Nueva postulación",
        message: `${application.freelancer.name} postuló a: ${job.title}`,
        data: JSON.stringify({
          jobPostingId: jobId,
          applicationId: application.id,
        }),
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: application,
        message: "Postulación enviada exitosamente.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Jobs:Apply] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
