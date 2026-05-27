/**
 * ============================================================================
 * ANBAY Servicios — reCAPTCHA Enterprise Guard
 * ============================================================================
 *
 * Unified middleware-style guard for reCAPTCHA Enterprise verification.
 * Used by API routes to verify tokens before processing sensitive operations.
 *
 * Usage in API routes:
 *   import { withRecaptchaGuard } from '@/lib/recaptcha-guard';
 *
 *   export async function POST(request: NextRequest) {
 *     const body = await request.json();
 *     const guardResult = await withRecaptchaGuard(body, 'LOGIN');
 *     if (!guardResult.ok) return guardResult.response;
 *     // ... proceed with authenticated logic
 *   }
 *
 * Reference: ARCHITECTURE.md Section 9.1
 * ============================================================================
 */

import { NextResponse } from 'next/server';
import { verifyRecaptcha } from '@/app/api/recaptcha/verify/route';

type RecaptchaAction =
  | 'LOGIN'
  | 'REGISTER'
  | 'KYC_UPLOAD'
  | 'CREATE_REQUEST'
  | 'WALLET_CREDITS'
  | 'BID_SUBMIT';

/**
 * Result of the reCAPTCHA guard check.
 * - ok: true → token is valid, proceed
 * - ok: false → response contains the error JSON to return
 */
interface RecaptchaGuardResult {
  ok: true;
  score?: number;
  action?: string;
}

interface RecaptchaGuardFail {
  ok: false;
  response: NextResponse;
}

/**
 * Verify a reCAPTCHA Enterprise token with the guard pattern.
 *
 * Returns an object that can be checked with `if (!result.ok)` to
 * short-circuit the API route and return the error response.
 *
 * If no token is provided, the guard passes (dev mode / optional reCAPTCHA).
 *
 * @param body - The request body containing `recaptchaToken`
 * @param expectedAction - The expected reCAPTCHA action
 * @param options - Optional configuration
 * @returns Guard result
 */
export async function withRecaptchaGuard(
  body: Record<string, unknown>,
  expectedAction: RecaptchaAction,
  options?: {
    /** If true, reCAPTCHA is required and absence blocks the request */
    required?: boolean;
  }
): Promise<RecaptchaGuardResult | RecaptchaGuardFail> {
  const token = body.recaptchaToken as string | undefined;

  // If no token and not required, pass through
  if (!token) {
    if (options?.required) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            success: false,
            error: 'Verificación de seguridad requerida. Recarga la página.',
            code: 'RECAPTCHA_REQUIRED',
          },
          { status: 403 }
        ),
      };
    }
    // Dev mode or optional — pass
    return { ok: true };
  }

  // Verify the token server-side
  const result = await verifyRecaptcha(token, expectedAction);

  if (!result.valid) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: result.error || 'Verificación de seguridad fallida.',
          code: 'RECAPTCHA_FAILED',
          data: { score: result.score, reasons: result.reasons },
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    score: result.score,
    action: result.action,
  };
}

/**
 * Actions that require mandatory reCAPTCHA verification.
 * Any API route handling these actions MUST verify the token.
 */
export const PROTECTED_ACTIONS: Record<
  string,
  { action: RecaptchaAction; required: boolean; description: string }
> = {
  login: {
    action: 'LOGIN',
    required: true,
    description: 'Inicio de sesión',
  },
  register: {
    action: 'REGISTER',
    required: true,
    description: 'Registro de cuenta',
  },
  kycUpload: {
    action: 'KYC_UPLOAD',
    required: true,
    description: 'Subida de documentos KYC',
  },
  createRequest: {
    action: 'CREATE_REQUEST',
    required: true,
    description: 'Creación de solicitud de servicio',
  },
  buyCredits: {
    action: 'WALLET_CREDITS',
    required: true,
    description: 'Compra de créditos',
  },
  submitBid: {
    action: 'BID_SUBMIT',
    required: true,
    description: 'Envío de cotización',
  },
  upload: {
    action: 'KYC_UPLOAD',
    required: true,
    description: 'Subida de archivos',
  },
} as const;
