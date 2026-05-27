import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync, requireRole } from "@/lib/auth-guard";
import { z } from "zod";

const availabilitySchema = z.object({
  availability: z.enum(["AVAILABLE", "BUSY", "UNAVAILABLE"]),
});

/**
 * PATCH /api/freelancers/[id]/availability
 * Update freelancer availability. Requires FREELANCE role + JWT auth + own profile.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const roleCheck = requireRole(auth.user, ["FREELANCE"]);
    if (!roleCheck.ok) return roleCheck.response;

    const { id: targetUserId } = await params;

    // Security: only update own profile
    if (targetUserId !== auth.user.userId) {
      return NextResponse.json({ success: false, error: "Solo puedes actualizar tu propia disponibilidad." }, { status: 403 });
    }

    const body = await request.json();
    const parsed = availabilitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: "Estado de disponibilidad inválido. Use: AVAILABLE, BUSY, o UNAVAILABLE." }, { status: 400 });
    }

    const { availability } = parsed.data;
    const userId = auth.user.userId;

    const user = await db.user.findUnique({ where: { id: userId }, include: { freelancerProfile: true } });
    if (!user || user.role !== "FREELANCE") {
      return NextResponse.json({ success: false, error: "Solo los freelancers pueden actualizar su disponibilidad." }, { status: 403 });
    }
    if (!user.freelancerProfile) {
      return NextResponse.json({ success: false, error: "Perfil de freelancer no encontrado." }, { status: 404 });
    }

    const profile = await db.freelancerProfile.update({
      where: { userId },
      data: { availability },
    });

    if (availability === "UNAVAILABLE") {
      await db.notification.create({
        data: { userId, type: "KYC_STATUS", title: "Estado actualizado", message: "Tu perfil ahora está en modo No Disponible. No recibirás alertas de tickets nuevos." },
      });
    } else if (availability === "AVAILABLE") {
      await db.notification.create({
        data: { userId, type: "KYC_STATUS", title: "¡Estás disponible!", message: "Tu perfil está activo. Recibirás alertas de tickets nuevos en tu zona." },
      });
    }

    return NextResponse.json({
      success: true,
      data: { userId, availability: profile.availability, previousAvailability: user.freelancerProfile.availability },
      message: `Disponibilidad actualizada a: ${availability}`,
    });
  } catch (error) {
    console.error("[Freelancers:Availability] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
