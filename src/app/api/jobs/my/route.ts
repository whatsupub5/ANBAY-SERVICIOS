import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync } from "@/lib/auth-guard";

// ============================================================================
// ANBAY Servicios — Jobs (Eje 2) — My Jobs & Applications
// ============================================================================

/**
 * GET /api/jobs/my — Get current user's jobs or applications
 *
 * Query params:
 *   ?view=postings     — return only posted jobs (CORPORATE)
 *   ?view=applications — return only applications (FREELANCE)
 *   ?page=1            — pagination page (default: 1)
 *   ?limit=20          — pagination limit (default: 20)
 *
 * CORPORATE → returns their posted jobs with _count.applications
 * FREELANCE → returns their applications with job details
 * CLIENT → returns empty arrays
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const { userId, role } = auth.user;
    const { searchParams } = new URL(request.url);
    const view = searchParams.get("view") || undefined;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");

    const result: { postings: unknown[]; applications: unknown[] } = {
      postings: [],
      applications: [],
    };

    // CORPORATE: return posted jobs
    if (role === "CORPORATE" && view !== "applications") {
      const where: Record<string, unknown> = { corporateId: userId };

      const [postings, total] = await Promise.all([
        db.jobPosting.findMany({
          where,
          include: {
            _count: { select: { applications: true } },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * limit,
          take: limit,
        }),
        db.jobPosting.count({ where }),
      ]);

      result.postings = postings.map((job) => ({
        ...job,
        requiredSkills: JSON.parse(job.requiredSkills || "[]"),
        currentApplicantCount: job._count.applications,
        _count: undefined,
      }));

      // Attach pagination info
      Object.assign(result, {
        postingsPagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    }

    // FREELANCE: return their applications with job details
    if (role === "FREELANCE" && view !== "postings") {
      const where: Record<string, unknown> = { freelancerId: userId };

      const [applications, total] = await Promise.all([
        db.jobApplication.findMany({
          where,
          include: {
            jobPosting: {
              select: {
                id: true,
                title: true,
                description: true,
                salary: true,
                salaryType: true,
                locationName: true,
                category: true,
                status: true,
                createdAt: true,
                corporate: {
                  select: {
                    id: true,
                    name: true,
                    avatarUrl: true,
                    corporateProfile: {
                      select: {
                        companyName: true,
                        logoUrl: true,
                        industry: true,
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * limit,
          take: limit,
        }),
        db.jobApplication.count({ where }),
      ]);

      result.applications = applications;

      Object.assign(result, {
        applicationsPagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    }

    // CLIENT: returns empty arrays (clients don't use jobs)
    // No action needed, default is already empty

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("[Jobs:MyJobs] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
