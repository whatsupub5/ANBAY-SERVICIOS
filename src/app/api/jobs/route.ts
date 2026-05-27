import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";
import { z } from "zod";

// ============================================================================
// ANBAY Servicios — Jobs (Eje 2) — List & Create
// ============================================================================

const createJobSchema = z.object({
  title: z.string().min(5, "El título debe tener al menos 5 caracteres."),
  description: z.string().min(20, "Describe la vacante con al menos 20 caracteres."),
  salary: z.number().min(0).optional(),
  salaryType: z
    .enum(["MONTHLY", "BIWEEKLY", "WEEKLY", "HOURLY", "PROJECT"])
    .default("MONTHLY"),
  location: z.string().optional(),
  locationName: z.string().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  category: z.string().optional(),
  requiredSkills: z.array(z.string()).max(15).default([]),
  maxApplicants: z.number().int().min(1).max(200).default(50),
});

/**
 * GET /api/jobs — List open job postings
 * Public browse (no auth required for reading)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "OPEN";
    const category = searchParams.get("category") || undefined;
    const salaryType = searchParams.get("salaryType") || undefined;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");

    const where: Record<string, unknown> = { status };
    if (category) where.category = category;
    if (salaryType) where.salaryType = salaryType;

    const [jobs, total] = await Promise.all([
      db.jobPosting.findMany({
        where,
        include: {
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
          _count: { select: { applications: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.jobPosting.count({ where }),
    ]);

    const formattedJobs = jobs.map((job) => ({
      ...job,
      requiredSkills: JSON.parse(job.requiredSkills || "[]"),
      currentApplicantCount: job._count.applications,
      _count: undefined,
    }));

    return NextResponse.json({
      success: true,
      data: {
        jobs: formattedJobs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("[Jobs:List] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/jobs — Create job posting (CORPORATE only)
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["CORPORATE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const userId = auth.user.userId;
    const body = await request.json();

    const parsed = createJobSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = (parsed.error as any).errors?.[0];
      return NextResponse.json(
        { success: false, error: firstError?.message || "Datos inválidos." },
        { status: 400 }
      );
    }

    const {
      title,
      description,
      salary,
      salaryType,
      location,
      locationName,
      latitude,
      longitude,
      category,
      requiredSkills,
      maxApplicants,
    } = parsed.data;

    const job = await db.jobPosting.create({
      data: {
        corporateId: userId,
        title,
        description,
        salary: salary ?? null,
        salaryType,
        location: location || null,
        locationName: locationName || null,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        category: category || null,
        requiredSkills: JSON.stringify(requiredSkills),
        maxApplicants,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: { ...job, requiredSkills },
        message: "Vacante publicada exitosamente.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Jobs:Create] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
