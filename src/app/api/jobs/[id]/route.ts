import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";
import { z } from "zod";

// ============================================================================
// ANBAY Servicios — Jobs (Eje 2) — Job Detail, Update & Delete
// ============================================================================

const updateJobSchema = z.object({
  title: z.string().min(5, "El título debe tener al menos 5 caracteres.").optional(),
  description: z.string().min(20, "Describe la vacante con al menos 20 caracteres.").optional(),
  salary: z.number().min(0).nullable().optional(),
  salaryType: z
    .enum(["MONTHLY", "BIWEEKLY", "WEEKLY", "HOURLY", "PROJECT"])
    .optional(),
  location: z.string().nullable().optional(),
  locationName: z.string().nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  category: z.string().nullable().optional(),
  requiredSkills: z.array(z.string()).max(15).optional(),
  maxApplicants: z.number().int().min(1).max(200).optional(),
  status: z.enum(["OPEN", "CLOSED"]).optional(),
});

/**
 * GET /api/jobs/[id] — Job posting detail (public)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const job = await db.jobPosting.findUnique({
      where: { id },
      include: {
        corporate: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            phone: true,
            locationName: true,
            corporateProfile: {
              select: {
                companyName: true,
                logoUrl: true,
                industry: true,
                companySize: true,
                description: true,
              },
            },
          },
        },
        _count: { select: { applications: true } },
      },
    });

    if (!job) {
      return NextResponse.json(
        { success: false, error: "Vacante no encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...job,
        requiredSkills: JSON.parse(job.requiredSkills || "[]"),
        currentApplicantCount: job._count.applications,
        _count: undefined,
      },
    });
  } catch (error) {
    console.error("[Jobs:GetById] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/jobs/[id] — Update a job posting (CORPORATE owner only)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["CORPORATE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const userId = auth.user.userId;
    const { id } = await params;

    // Verify ownership
    const existingJob = await db.jobPosting.findUnique({
      where: { id },
    });

    if (!existingJob) {
      return NextResponse.json(
        { success: false, error: "Vacante no encontrada." },
        { status: 404 }
      );
    }

    if (existingJob.corporateId !== userId) {
      return NextResponse.json(
        { success: false, error: "No tienes permisos para editar esta vacante." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateJobSchema.safeParse(body);

    if (!parsed.success) {
      const firstError = (parsed.error as any).errors?.[0];
      return NextResponse.json(
        { success: false, error: firstError?.message || "Datos inválidos." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Don't allow updating FILLED jobs
    if (existingJob.status === "FILLED" && data.status) {
      return NextResponse.json(
        { success: false, error: "No puedes modificar una vacante que ya fue ocupada." },
        { status: 400 }
      );
    }

    // Build update payload
    const updateData: Record<string, unknown> = {};

    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.salary !== undefined) updateData.salary = data.salary;
    if (data.salaryType !== undefined) updateData.salaryType = data.salaryType;
    if (data.location !== undefined) updateData.location = data.location;
    if (data.locationName !== undefined) updateData.locationName = data.locationName;
    if (data.latitude !== undefined) updateData.latitude = data.latitude;
    if (data.longitude !== undefined) updateData.longitude = data.longitude;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.requiredSkills !== undefined)
      updateData.requiredSkills = JSON.stringify(data.requiredSkills);
    if (data.maxApplicants !== undefined) updateData.maxApplicants = data.maxApplicants;

    // If status changed to CLOSED, set expiresAt to now
    if (data.status === "CLOSED") {
      updateData.status = "CLOSED";
      updateData.expiresAt = new Date();
    } else if (data.status === "OPEN" && existingJob.status === "CLOSED") {
      // Reopening: reset expiresAt to 7 days from now
      updateData.status = "OPEN";
      updateData.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }

    const updatedJob = await db.jobPosting.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      data: {
        ...updatedJob,
        requiredSkills: JSON.parse(updatedJob.requiredSkills || "[]"),
      },
      message: "Vacante actualizada exitosamente.",
    });
  } catch (error) {
    console.error("[Jobs:Update] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/jobs/[id] — Close a job posting (CORPORATE owner only, soft delete)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["CORPORATE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const userId = auth.user.userId;
    const { id } = await params;

    // Verify ownership
    const existingJob = await db.jobPosting.findUnique({
      where: { id },
    });

    if (!existingJob) {
      return NextResponse.json(
        { success: false, error: "Vacante no encontrada." },
        { status: 404 }
      );
    }

    if (existingJob.corporateId !== userId) {
      return NextResponse.json(
        { success: false, error: "No tienes permisos para eliminar esta vacante." },
        { status: 403 }
      );
    }

    // Only allow deleting OPEN or CLOSED jobs (not FILLED with active hires)
    if (existingJob.status === "FILLED") {
      return NextResponse.json(
        {
          success: false,
          error: "No puedes eliminar una vacante que ya fue ocupada. Cierra las contrataciones primero.",
        },
        { status: 400 }
      );
    }

    // Soft delete: set status to CLOSED and expiresAt to now
    const updatedJob = await db.jobPosting.update({
      where: { id },
      data: {
        status: "CLOSED",
        expiresAt: new Date(),
      },
    });

    // Reject all SUBMITTED applications
    const rejectedApps = await db.jobApplication.updateMany({
      where: {
        jobPostingId: id,
        status: "SUBMITTED",
      },
      data: {
        status: "REJECTED",
      },
    });

    // Notify rejected freelancers
    if (rejectedApps.count > 0) {
      const rejectedApplications = await db.jobApplication.findMany({
        where: {
          jobPostingId: id,
          status: "REJECTED",
        },
        select: { freelancerId: true },
      });

      await db.notification.createMany({
        data: rejectedApplications.map((app) => ({
          userId: app.freelancerId,
          type: "BID_ACCEPTED",
          title: "Vacante cerrada",
          message: `La vacante "${existingJob.title}" ha sido cerrada por la empresa.`,
          data: JSON.stringify({ jobPostingId: id }),
        })),
      });
    }

    return NextResponse.json({
      success: true,
      data: { id: updatedJob.id, status: updatedJob.status },
      message:
        rejectedApps.count > 0
          ? `Vacante cerrada. ${rejectedApps.count} postulaciones rechazadas automáticamente.`
          : "Vacante cerrada exitosamente.",
    });
  } catch (error) {
    console.error("[Jobs:Delete] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
