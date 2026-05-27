import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { comparePassword, signAccessToken, signRefreshToken } from "@/lib/auth";
import { validateBody, loginSchema } from "@/schemas";
import { verifyRecaptcha } from "@/app/api/recaptcha/verify/route";

/**
 * POST /api/auth/login
 * Login con bcrypt.compare + JWT tokens + reCAPTCHA Enterprise
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Zod validation
    const validation = validateBody(loginSchema, body);
    if (!validation.ok) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const { email, password, recaptchaToken } = validation.data;

    // reCAPTCHA Enterprise verification
    if (recaptchaToken) {
      const captchaResult = await verifyRecaptcha(recaptchaToken, "LOGIN");
      if (!captchaResult.valid) {
        console.warn(
          `[Auth:Login] 🚫 Blocked by reCAPTCHA: score=${captchaResult.score}`
        );
        return NextResponse.json(
          {
            success: false,
            error: "Actividad sospechosa detectada. Tu intento fue bloqueado por seguridad.",
            data: { blocked: true, score: captchaResult.score, reasons: captchaResult.reasons },
          },
          { status: 403 }
        );
      }
    }

    // Find user with relations
    const user = await db.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        kyc: { select: { status: true, biometricMatch: true } },
        freelancerProfile: {
          select: { id: true, headline: true, rating: true, totalJobs: true, isVerified: true, availability: true },
        },
        corporateProfile: {
          select: { id: true, companyName: true, isVerified: true },
        },
        wallet: {
          select: { id: true, balance: true, totalEarned: true, totalSpent: true },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Usuario no encontrado." },
        { status: 404 }
      );
    }

    // Verify password with bcrypt
    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: "Contraseña incorrecta." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { success: false, error: "Cuenta desactivada. Contacta soporte." },
        { status: 403 }
      );
    }

    // Generate JWT tokens
    const tokenPayload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = await signAccessToken(tokenPayload);
    const refreshToken = await signRefreshToken(tokenPayload);

    // Fetch summary stats
    const [unreadCount, activeTickets] = await Promise.all([
      db.notification.count({ where: { userId: user.id, isRead: false } }),
      db.serviceTicket.count({
        where: {
          clientId: user.id,
          status: { in: ["OPEN", "BIDDING_CLOSED", "AWARDED", "IN_PROGRESS"] },
        },
      }),
    ]);

    let pendingBids = 0;
    if (user.role === "FREELANCE") {
      pendingBids = await db.bid.count({
        where: { freelancerId: user.id, status: "PENDING" },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        expiresIn: 86400, // 24h in seconds
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          role: user.role,
          isVerified: user.isVerified,
          isActive: user.isActive,
          latitude: user.latitude,
          longitude: user.longitude,
          locationName: user.locationName,
          createdAt: user.createdAt,
        },
        kyc: user.kyc
          ? { status: user.kyc.status, biometricMatch: user.kyc.biometricMatch }
          : null,
        freelancerProfile: user.freelancerProfile || null,
        corporateProfile: user.corporateProfile || null,
        wallet: user.wallet || null,
        meta: {
          unreadNotifications: unreadCount,
          activeTickets,
          pendingBids,
        },
      },
    });
  } catch (error) {
    console.error("[Auth:Login] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
