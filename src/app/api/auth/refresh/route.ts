import { NextRequest, NextResponse } from "next/server";
import { verifyRefreshToken, signAccessToken, signRefreshToken } from "@/lib/auth";
import { validateBody, refreshTokenSchema } from "@/schemas";

/**
 * POST /api/auth/refresh
 * Renueva access token usando refresh token
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = validateBody(refreshTokenSchema, body);
    if (!validation.ok) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const payload = await verifyRefreshToken(validation.data.refreshToken);
    if (!payload) {
      return NextResponse.json(
        { success: false, error: "Token de refresco inválido o expirado. Inicia sesión de nuevo." },
        { status: 401 }
      );
    }

    // Issue new tokens
    const tokenPayload = { userId: payload.userId, email: payload.email, role: payload.role };
    const [newAccessToken, newRefreshToken] = await Promise.all([
      signAccessToken(tokenPayload),
      signRefreshToken(tokenPayload),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresIn: 86400,
      },
    });
  } catch (error) {
    console.error("[Auth:Refresh] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
