import { NextRequest, NextResponse } from "next/server";

// ============================================================================
// ANBAY Servicios — Global API Security Middleware
// ============================================================================
//
// This middleware provides a defense-in-depth layer for API routes.
// Individual route handlers still use requireAuthAsync() for fine-grained auth.
//
// PUBLIC routes (no JWT required):
//   - /api/auth/login, /api/auth/register, /api/auth/refresh
//   - /api/freelancers (browse directory)
//   - /api/push/vapid-key
//   - /api/upload (GET - bucket info only)
//   - /api/payments/webhook (Stripe signature verification)
//   - /api/push/send (internal service - x-internal-secret header)
//   - /api/recaptcha/verify
//   - /api (root)
//
// PROTECTED routes (JWT required):
//   - All other /api/* routes
// ============================================================================

const PUBLIC_PATHS = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/refresh",
  "/api/auth/logout",
  "/api/freelancers",
  "/api/freelancers/nearby",
  "/api/jobs",
  "/api/credits/packages",
  "/api/push/vapid-key",
  "/api/push/send",
  "/api/recaptcha/verify",
  "/api/payments/webhook",
  "/api/seed",
];

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const RECAPTCHA_BYPASS_PATHS = new Set([
  "/api/recaptcha/verify",
  "/api/payments/webhook",
  "/api/push/send",
]);

const RECAPTCHA_ACTION_BY_PATH: Record<string, string> = {
  "/api/auth/login": "LOGIN",
  "/api/auth/register": "REGISTER",
  "/api/tickets": "CREATE_REQUEST",
  "/api/upload": "KYC_UPLOAD",
};

async function verifyRecaptchaToken(token: string, action: string): Promise<boolean> {
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY || "";
  const projectId =
    process.env.RECAPTCHA_ENTERPRISE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    "anbay-servicios";
  const siteKey = process.env.RECAPTCHA_ENTERPRISE_SITE_KEY || "";

  if (!apiKey || apiKey.startsWith("your_")) {
    return true;
  }

  try {
    const endpoint = `https://recaptchaenterprise.googleapis.com/v1/projects/${projectId}/assessments?key=${apiKey}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: {
          token,
          siteKey,
          expectedAction: action,
        },
      }),
    });

    if (!response.ok) return false;

    const data = (await response.json()) as {
      tokenProperties?: { valid?: boolean; action?: string };
      riskAnalysis?: { score?: number };
    };

    const valid = Boolean(data.tokenProperties?.valid);
    const actionMatch =
      !data.tokenProperties?.action || data.tokenProperties.action === action;
    const score = data.riskAnalysis?.score ?? 0;
    return valid && actionMatch && score >= 0.5;
  } catch {
    return false;
  }
}

function isPublicPath(pathname: string): boolean {
  // Exact match
  if (PUBLIC_PATHS.includes(pathname)) return true;

  // Prefix match for paths with dynamic segments
  // e.g. /api/freelancers/nearby is already listed above
  // /api/freelancers/[id] — GET is public for browsing
  if (pathname.match(/^\/api\/freelancers\/[^/]+$/)) {
    return true;
  }

  // /api/jobs/[id] — GET is public for browsing
  if (pathname.match(/^\/api\/jobs\/[^/]+$/)) {
    return true;
  }

  // /api/reviews/[userId] — GET is public for browsing
  if (pathname.match(/^\/api\/reviews\/[^/]+$/)) {
    return true;
  }

  // /api/upload GET is public (bucket info)
  if (pathname === "/api/upload") return true;

  // /api/credits/packages — public
  if (pathname === "/api/credits/packages") return true;

  // /api/tickets/[id] GET — needs auth (private data), handled by route

  return false;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only intercept /api/* routes
  if (!pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Enforce reCAPTCHA enterprise on API mutations except explicit bypass routes.
  if (MUTATING_METHODS.has(request.method) && !RECAPTCHA_BYPASS_PATHS.has(pathname)) {
    const action = RECAPTCHA_ACTION_BY_PATH[pathname] || "UNKNOWN";
    const headerToken = request.headers.get("x-recaptcha-token");

    if (!headerToken) {
      return NextResponse.json(
        {
          success: false,
          error: "Token de seguridad reCAPTCHA requerido para mutaciones.",
          code: "RECAPTCHA_REQUIRED",
        },
        { status: 403 }
      );
    }

    return verifyRecaptchaToken(headerToken, action).then((ok) => {
      if (!ok) {
        return NextResponse.json(
          {
            success: false,
            error: "Verificación reCAPTCHA fallida.",
            code: "RECAPTCHA_FAILED",
          },
          { status: 403 }
        );
      }

      const response = NextResponse.next();
      response.headers.set("X-Content-Type-Options", "nosniff");
      response.headers.set("X-Frame-Options", "DENY");
      response.headers.set("X-XSS-Protection", "1; mode=block");
      response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      return response;
    });
  }

  // Allow public routes
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // For protected routes, check for Authorization header
  // Note: This is a lightweight check. Full JWT verification happens
  // in each route handler via requireAuthAsync(). This middleware
  // provides an early rejection for requests without any auth header.
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json(
      {
        success: false,
        error: "Autenticación requerida. Inicia sesión para continuar.",
        code: "AUTH_REQUIRED",
      },
      { status: 401 }
    );
  }

  // Add security headers to all API responses
  const response = NextResponse.next();
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  return response;
}

export const config = {
  matcher: [
    // Match all API routes
    "/api/:path*",
  ],
};
