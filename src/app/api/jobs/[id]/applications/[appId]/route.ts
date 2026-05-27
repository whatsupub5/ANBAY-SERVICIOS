import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";
import { z } from "zod";

// ============================================================================
// ANBAY Servicios — Jobs (Eje 2) — Update Application Status (Corporate Owner)
// ============================================================================

const updateApplicationSchema = z.object({
  status: z.enum(["INTERVIEWED", "REJECTED", "HIRED"]),
});

// Valid transitions: SUBMITTED → INTERVIEWED | REJECTED, INTERVIEWED → HIRED | REJECTED
const VALID_TRANSITIONS: Record<string, string[]> = {
  SUBMITTED: ["INTERVIEWED", "REJECTED"],
  INTERVIEWED: ["HIRED", "REJECTED"],
};

/**
 * PATCH /api/jobs/[id]/applications/[appId] — Update application status
 * CORPORATE owner only.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; appId: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["CORPORATE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const corporateId = auth.user.userId;
    const { id: jobId, appId } = await params;

    // Verify job ownership
    const job = await db.jobPosting.findUnique({
      where: { id: jobId, corporateId },
    });

    if (!job) {
      return NextResponse.json(
        { success: false, error: "Vacante no encontrada o no tienes permisos." },
        { status: 404 }
      );
    }

    // Verify application belongs to the job
    const application = await db.jobApplication.findUnique({
      where: { id: appId, jobPostingId: jobId },
      include: {
        freelancer: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!application) {
      return NextResponse.json(
        { success: false, error: "Postulación no encontrada." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = updateApplicationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Estado inválido. Valores permitidos: INTERVIEWED, REJECTED, HIRED." },
        { status: 400 }
      );
    }

    const newStatus = parsed.data.status;

    // Validate transition
    const allowedTransitions = VALID_TRANSITIONS[application.status];
    if (!allowedTransitions || !allowedTransitions.includes(newStatus)) {
      return NextResponse.json(
        {
          success: false,
          error: `Transición inválida. No se puede cambiar de "${application.status}" a "${newStatus}".`,
        },
        { status: 400 }
      );
    }

    // Handle HIRED status — use transaction to update application, job, and create notification
    if (newStatus === "HIRED") {
      const result = await db.$transaction(async (tx) => {
        // Update application status
        const updatedApp = await tx.jobApplication.update({
          where: { id: appId },
          data: { status: "HIRED" },
          include: {
            freelancer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        });

        // Update job status to FILLED
        const updatedJob = await tx.jobPosting.update({
          where: { id: jobId },
          data: {
            status: "FILLED",
            expiresAt: new Date(),
          },
        });

        // Set currentApplicantCount to actual count
        const appCount = await tx.jobApplication.count({
          where: { jobPostingId: jobId },
        });

        await tx.jobPosting.update({
          where: { id: jobId },
          data: { currentApplicantCount: appCount },
        });

        // Create notification for the hired freelancer
        await tx.notification.create({
          data: {
            userId: updatedApp.freelancer.id,
            type: "BID_ACCEPTED",
            title: "¡Felicidades! Fuiste seleccionado",
            message: `Fuiste seleccionado para la vacante "${job.title}". Contacta a la empresa para los siguientes pasos.`,
            data: JSON.stringify({
              jobPostingId: jobId,
              applicationId: appId,
            }),
          },
        });

        // Reject all other SUBMITTED applications for this job
        const otherApplications = await tx.jobApplication.findMany({
          where: {
            jobPostingId: jobId,
            status: "SUBMITTED",
            id: { not: appId },
          },
          select: { id: true, freelancerId: true },
        });

        if (otherApplications.length > 0) {
          await tx.jobApplication.updateMany({
            where: {
              jobPostingId: jobId,
              status: "SUBMITTED",
              id: { not: appId },
            },
            data: { status: "REJECTED" },
          });

          // Notify other rejected applicants
          await tx.notification.createMany({
            data: otherApplications.map((app) => ({
              userId: app.freelancerId,
              type: "BID_ACCEPTED",
              title: "Postulación no seleccionada",
              message: `La vacante "${job.title}" ya fue ocupada. Te invitamos a seguir aplicando.`,
              data: JSON.stringify({ jobPostingId: jobId }),
            })),
          });
        }

        return updatedApp;
      });

      return NextResponse.json({
        success: true,
        data: result,
        message: `${application.freelancer.name} fue seleccionado para la vacante. La vacante ahora está ocupada.`,
      });
    }

    // Handle REJECTED status
    if (newStatus === "REJECTED") {
      const updatedApp = await db.jobApplication.update({
        where: { id: appId },
        data: { status: "REJECTED" },
      });

      // Notify freelancer about rejection
      await db.notification.create({
        data: {
          userId: application.freelancer.id,
          type: "BID_ACCEPTED",
          title: "Postulación rechazada",
          message: `Tu postulación a "${job.title}" no fue seleccionada. Te animamos a seguir buscando oportunidades.`,
          data: JSON.stringify({ jobPostingId: jobId }),
        },
      });

      return NextResponse.json({
        success: true,
        data: updatedApp,
        message: "Postulación rechazada.",
      });
    }

    // Handle INTERVIEWED status
    const updatedApp = await db.jobApplication.update({
      where: { id: appId },
      data: { status: "INTERVIEWED" },
    });

    // Notify freelancer about interview
    await db.notification.create({
      data: {
        userId: application.freelancer.id,
        type: "BID_RECEIVED",
        title: "Invitación a entrevista",
        message: `Fuiste preseleccionado para "${job.title}". Prepárate para la entrevista.`,
        data: JSON.stringify({ jobPostingId: jobId }),
      },
    });

    return NextResponse.json({
      success: true,
      data: updatedApp,
      message: "Estado actualizado a ENTREVISTADO.",
    });
  } catch (error) {
    console.error("[Jobs:UpdateApplication] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
