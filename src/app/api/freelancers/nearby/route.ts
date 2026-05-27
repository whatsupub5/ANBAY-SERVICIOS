import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { haversineDistanceKm } from "@/lib/geospatial";

/**
 * GET /api/freelancers/nearby?latitude=7.89&longitude=-72.5&radius=10&category=electricidad&skill=plomeria
 * Find verified freelancers near a geographic point.
 *
 * PostGIS equivalent:
 *   SELECT fp.*, u.name, u.avatarUrl, u.locationName
 *   FROM freelancer_profiles fp
 *   JOIN users u ON fp.user_id = u.id
 *   WHERE fp.is_verified = true
 *   AND ST_DWithin(
 *     ST_MakePoint(fp.longitude, fp.latitude)::geography,
 *     ST_MakePoint(?, ?)::geography,
 *     ? * 1000  -- meters
 *   )
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const latitude = parseFloat(searchParams.get("latitude") || "0");
    const longitude = parseFloat(searchParams.get("longitude") || "0");
    const radiusKm = parseFloat(searchParams.get("radius") || "10");
    const category = searchParams.get("category") || undefined;
    const limit = parseInt(searchParams.get("limit") || "20");

    if (!latitude || !longitude) {
      return NextResponse.json(
        { success: false, error: "Latitud y longitud son obligatorias." },
        { status: 400 }
      );
    }

    // Get all verified freelancers with location
    const freelancers = await db.freelancerProfile.findMany({
      where: {
        isVerified: true,
        latitude: { not: null },
        longitude: { not: null },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            phone: true,
            locationName: true,
          },
        },
      },
      orderBy: { rating: "desc" },
      take: limit * 3, // Over-fetch for filtering
    });

    // Filter by distance and optional category using Haversine
    const nearby = freelancers
      .filter((f) => {
        const dist = haversineDistanceKm(latitude, longitude, f.latitude!, f.longitude!);
        if (dist > radiusKm) return false;

        if (category && category !== "otro") {
          const skills: string[] = JSON.parse(f.skills || "[]");
          if (!skills.includes(category)) return false;
        }
        return true;
      })
      .map((f) => ({
        ...f,
        distance: Math.round(haversineDistanceKm(latitude, longitude, f.latitude!, f.longitude!) * 10) / 10,
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, limit);

    return NextResponse.json({
      success: true,
      data: {
        freelancers: nearby,
        search: {
          latitude,
          longitude,
          radiusKm,
          category: category || "all",
          resultCount: nearby.length,
        },
      },
    });
  } catch (error) {
    console.error("[Freelancers:Nearby] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
