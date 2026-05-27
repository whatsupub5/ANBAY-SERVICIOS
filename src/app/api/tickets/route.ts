import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { haversineDistanceKm } from "@/lib/geospatial";
import { verifyRecaptcha } from "@/app/api/recaptcha/verify/route";
import { requireAuthAsync } from "@/lib/auth-guard";
import { validateBody, createTicketSchema } from "@/schemas";

/**
 * GET /api/tickets — List tickets (auth required)
 * POST /api/tickets — Create ticket (auth required, Zod validated)
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const category = searchParams.get("category") || undefined;
    const clientId = searchParams.get("clientId") || undefined;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (category) where.category = category;
    if (clientId) where.clientId = clientId;

    const [tickets, total] = await Promise.all([
      db.serviceTicket.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, avatarUrl: true, locationName: true } },
          bids: {
            include: {
              freelancer: { select: { id: true, name: true, avatarUrl: true } },
              freelancerProfile: { select: { rating: true, totalJobs: true, skills: true } },
            },
            orderBy: { amount: "asc" },
            take: 5,
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.serviceTicket.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: { tickets, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    console.error("[Tickets:List] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const body = await request.json();
    const validation = validateBody(createTicketSchema, body);
    if (!validation.ok) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    const clientId = auth.user.userId;
    const { title, description, category, urgency, latitude, longitude, locationName, budgetMin, budgetMax, maxBids, recaptchaToken } = validation.data;

    // reCAPTCHA verification
    if (recaptchaToken) {
      const captchaResult = await verifyRecaptcha(recaptchaToken, "CREATE_REQUEST");
      if (!captchaResult.valid) {
        return NextResponse.json(
          { success: false, error: "Actividad sospechosa detectada.", data: { blocked: true } },
          { status: 403 }
        );
      }
    }

    // Create ticket
    const ticket = await db.serviceTicket.create({
      data: {
        clientId,
        title,
        description,
        category,
        urgency,
        latitude,
        longitude,
        locationName: locationName || null,
        budgetMin: budgetMin ?? null,
        budgetMax: budgetMax ?? null,
        maxBids,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    // Find nearby freelancers (Haversine)
    const allFreelancers = await db.freelancerProfile.findMany({
      where: { isVerified: true, availability: "AVAILABLE", latitude: { not: null }, longitude: { not: null } },
      include: { user: { select: { id: true, name: true, avatarUrl: true, locationName: true } } },
    });

    const SEARCH_RADIUS_KM = 10;
    const nearbyFreelancers = allFreelancers
      .filter((f) => {
        if (!f.latitude || !f.longitude) return false;
        const skills: string[] = JSON.parse(f.skills || "[]");
        if (category && category !== "otro" && !skills.includes(category)) return false;
        return haversineDistanceKm(latitude, longitude, f.latitude, f.longitude) <= SEARCH_RADIUS_KM;
      })
      .map((f) => ({
        ...f,
        distance: Math.round(haversineDistanceKm(latitude, longitude, f.latitude!, f.longitude!) * 10) / 10,
      }))
      .sort((a, b) => a.distance - b.distance);

    return NextResponse.json({
      success: true,
      data: {
        ticket,
        geospatial: {
          searchRadiusKm: SEARCH_RADIUS_KM,
          nearbyFreelancersCount: nearbyFreelancers.length,
          nearbyFreelancers: nearbyFreelancers.slice(0, 10).map((f) => ({
            profileId: f.id, userId: f.userId, name: f.user?.name, avatarUrl: f.user?.avatarUrl,
            rating: f.rating, totalJobs: f.totalJobs, distance: f.distance, headline: f.headline,
          })),
        },
      },
      message: `Ticket creado. ${nearbyFreelancers.length} técnicos verificados encontrados en ${SEARCH_RADIUS_KM} km.`,
    }, { status: 201 });
  } catch (error) {
    console.error("[Tickets:Create] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
