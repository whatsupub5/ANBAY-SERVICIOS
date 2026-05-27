import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/auth/logout
 * Invalida sesión del lado del cliente (stateless JWT)
 */
export async function POST(request: NextRequest) {
  // JWT is stateless — client must discard the token.
  // In production with Redis: add token to blacklist.
  return NextResponse.json({
    success: true,
    message: "Sesión cerrada exitosamente.",
  });
}
