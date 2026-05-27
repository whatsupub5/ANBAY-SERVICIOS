import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/recaptcha/verify
 *
 * ANBAY Servicios — Server-side reCAPTCHA Enterprise Assessment API
 *
 * Verifies a token against Google Cloud reCAPTCHA Enterprise using the
 * Assessments API endpoint with our existing GOOGLE_CLOUD_API_KEY.
 *
 * Endpoint:
 *   POST https://recaptchaenterprise.googleapis.com/v1/projects/{PROJECT_ID}/assessments?key={API_KEY}
 *
 * The response includes:
 *   - riskAnalysis.score (0.0 = bot, 1.0 = human)
 *   - tokenProperties.valid (boolean)
 *   - tokenProperties.action (must match expectedAction)
 *
 * Score threshold: < 0.5 = block (bot detected)
 */

const GOOGLE_CLOUD_API_KEY = process.env.GOOGLE_CLOUD_API_KEY || "";
const PROJECT_ID = process.env.RECAPTCHA_ENTERPRISE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "anbay-servicios";
const SITE_KEY = process.env.RECAPTCHA_ENTERPRISE_SITE_KEY || "";

const ASSESSMENT_URL = `https://recaptchaenterprise.googleapis.com/v1/projects/${PROJECT_ID}/assessments?key=${GOOGLE_CLOUD_API_KEY}`;

// Score threshold: below this = bot
const BOT_SCORE_THRESHOLD = 0.5;

export type RecaptchaAction =
  | "LOGIN"
  | "REGISTER"
  | "KYC_UPLOAD"
  | "CREATE_REQUEST"
  | "WALLET_CREDITS"
  | "BID_SUBMIT";

// ─── Enterprise Assessment Response Types ────────────────────────────────────

interface EnterpriseAssessmentResponse {
  tokenProperties?: {
    valid: boolean;
    hostname?: string;
    action?: string;
    createTime?: string;
  };
  riskAnalysis?: {
    score: number;
    reasons?: string[];
  };
  event?: {
    token?: string;
    siteKey?: string;
    expectedAction?: string;
  };
}

interface VerifyResult {
  valid: boolean;
  score?: number;
  action?: string;
  error?: string;
  reasons?: string[];
}

/**
 * Verify a reCAPTCHA Enterprise token server-side.
 *
 * Uses the Google Cloud reCAPTCHA Enterprise Assessments API.
 * If GOOGLE_CLOUD_API_KEY is not configured or is clearly a placeholder,
 * verification is skipped (dev mode).
 *
 * @param token - The token from grecaptcha.enterprise.execute()
 * @param expectedAction - The action name that was used in execute()
 */
export async function verifyRecaptcha(
  token: string,
  expectedAction?: string
): Promise<VerifyResult> {
  // ─── Dev mode: skip if no API key or placeholder ──────────────────
  if (!GOOGLE_CLOUD_API_KEY || GOOGLE_CLOUD_API_KEY.startsWith("your_")) {
    console.log("[reCAPTCHA Enterprise] ⚠️ No API key configured — verification skipped (dev mode)");
    return { valid: true };
  }

  if (!token || token.trim().length === 0) {
    return { valid: false, error: "Token reCAPTCHA vacío o ausente." };
  }

  // ─── Build Enterprise assessment request ─────────────────────────
  const requestBody = {
    event: {
      token,
      siteKey: SITE_KEY,
      expectedAction: expectedAction || "UNKNOWN",
    },
  };

  try {
    const response = await fetch(ASSESSMENT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[reCAPTCHA Enterprise] Assessment API error ${response.status}: ${errorText}`
      );
      return {
        valid: false,
        error: "Verificación de seguridad fallida. Intenta de nuevo.",
      };
    }

    const data: EnterpriseAssessmentResponse = await response.json();

    // ─── Check token validity ─────────────────────────────────────
    if (!data.tokenProperties?.valid) {
      console.warn("[reCAPTCHA Enterprise] Invalid token");
      return {
        valid: false,
        error: "Token inválido o expirado. Recarga la página e intenta de nuevo.",
      };
    }

    // ─── Check action match ───────────────────────────────────────
    if (expectedAction && data.tokenProperties.action) {
      if (data.tokenProperties.action !== expectedAction) {
        console.warn(
          `[reCAPTCHA Enterprise] Action mismatch: expected "${expectedAction}", got "${data.tokenProperties.action}"`
        );
        return {
          valid: false,
          error: "Acción de seguridad no coincide. Recarga la página.",
        };
      }
    }

    // ─── Check risk score ─────────────────────────────────────────
    const score = data.riskAnalysis?.score ?? 0;
    const reasons = data.riskAnalysis?.reasons ?? [];

    if (score < BOT_SCORE_THRESHOLD) {
      console.warn(
        `[reCAPTCHA Enterprise] 🚫 Bot detected! score=${score}, reasons=[${reasons.join(", ")}]`
      );
      return {
        valid: false,
        score,
        reasons,
        error: "Actividad sospechosa detectada. Tu solicitud fue bloqueada por seguridad.",
      };
    }

    // ─── Passed ───────────────────────────────────────────────────
    console.log(
      `[reCAPTCHA Enterprise] ✅ Verified: score=${score}, action=${data.tokenProperties.action}`
    );

    return { valid: true, score, action: data.tokenProperties.action };
  } catch (error) {
    console.error("[reCAPTCHA Enterprise] Assessment error:", error);
    // Fail open on network errors — don't block legitimate users
    return { valid: true };
  }
}

// ─── API Route Handlers ─────────────────────────────────────────────────────

/**
 * GET /api/recaptcha/verify
 * Returns configuration info for client-side initialization.
 */
export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      siteKey: SITE_KEY,
      version: "enterprise",
      projectId: PROJECT_ID,
    },
  });
}

/**
 * POST /api/recaptcha/verify
 * Standalone endpoint to verify a reCAPTCHA Enterprise token.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, action } = body;

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Token reCAPTCHA es obligatorio." },
        { status: 400 }
      );
    }

    const result = await verifyRecaptcha(token, action);

    if (!result.valid) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || "Verificación fallida.",
          data: { score: result.score, reasons: result.reasons },
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        verified: true,
        score: result.score,
        action: result.action,
      },
    });
  } catch (error) {
    console.error("[reCAPTCHA Enterprise:Verify] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
