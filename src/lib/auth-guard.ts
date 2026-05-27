import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken, extractBearerToken, TokenPayload } from "@/lib/auth";
import { adminAuth } from "@/core";

// ============================================================================
// ANBAY Servicios — Route Authentication Helper
// ============================================================================

interface AuthResult {
  success: true;
  user: TokenPayload;
}

interface AuthError {
  success: false;
  response: NextResponse;
}

type AuthCheck = AuthResult | AuthError;

/**
 * Require JWT authentication on a request.
 * Returns { user } if valid, or { response } to send if invalid.
 *
 * Usage:
 *   const auth = requireAuth(request);
 *   if (!auth.success) return auth.response;
 *   const { userId } = auth.user;
 */
export function requireAuth(request: NextRequest): AuthCheck {
  const token = extractBearerToken(request);

  if (!token) {
    return {
      success: false,
      response: NextResponse.json(
        { success: false, error: "Token de autenticación requerido. Inicia sesión." },
        { status: 401 }
      ),
    };
  }

  // We need to verify asynchronously, so use sync version for middleware
  // For route handlers, use `requireAuthAsync` instead
  return {
    success: false,
    response: NextResponse.json(
      { success: false, error: "Usa requireAuthAsync en route handlers." },
      { status: 500 }
    ),
  };
}

/**
 * Async version for route handlers (can't use in Next.js middleware).
 *
 * Usage in any POST/GET handler:
 *   const auth = await requireAuthAsync(request);
 *   if (!auth.success) return auth.response;
 *   const { userId, email, role } = auth.user;
 */
export async function requireAuthAsync(request: NextRequest): Promise<AuthCheck> {
  const token = extractBearerToken(request);

  if (!token) {
    return {
      success: false,
      response: NextResponse.json(
        {
          success: false,
          error: "Token de autenticación requerido. Inicia sesión.",
          code: "AUTH_REQUIRED",
        },
        { status: 401 }
      ),
    };
  }

  const payload = await verifyAccessToken(token);
  if (payload) {
    return { success: true, user: payload };
  }

  // Fallback: allow Firebase ID token verification via Admin SDK.
  // This supports endpoints that receive a Firebase token directly.
  if (adminAuth) {
    try {
      const decoded = await adminAuth.verifyIdToken(token, true);
      return {
        success: true,
        user: {
          userId: decoded.uid,
          email: decoded.email || "",
          role: (decoded.role as string) || "CLIENT",
        },
      };
    } catch {
      // no-op: continue to invalid token response
    }
  }

  {
    return {
      success: false,
      response: NextResponse.json(
        {
          success: false,
          error: "Sesión expirada o inválida. Inicia sesión de nuevo.",
          code: "TOKEN_INVALID",
        },
        { status: 401 }
      ),
    };
  }
}

/**
 * Optional auth — returns user if token present, null if not.
 * Never returns an error response.
 */
export async function optionalAuth(
  request: NextRequest
): Promise<TokenPayload | null> {
  const token = extractBearerToken(request);
  if (!token) return null;
  return verifyAccessToken(token);
}

/**
 * Role guard — check if authenticated user has one of the allowed roles.
 *
 * Usage:
 *   const auth = await requireAuthAsync(request);
 *   if (!auth.success) return auth.response;
 *   const roleCheck = requireRole(auth.user, ["ADMIN", "CORPORATE"]);
 *   if (!roleCheck.ok) return roleCheck.response;
 */
export function requireRole(
  user: TokenPayload,
  allowedRoles: string[]
): { ok: true } | { ok: false; response: NextResponse } {
  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: `Acceso denegado. Se requiere rol: ${allowedRoles.join(" o ")}.`,
          code: "FORBIDDEN",
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true };
}
