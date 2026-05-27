import { NextRequest, NextResponse } from 'next/server';
import { adminAuth } from '@/core';

/**
 * POST /api/auth/reset-password
 *
 * Envía un correo electrónico de restablecimiento de contraseña
 * utilizando Firebase Auth. El correo incluye un enlace seguro
 * que permite al usuario definir una nueva contraseña.
 *
 * Request body: { email: string }
 * Response: { success: true, message: 'Correo enviado' }
 */

// ─── Zod-like inline validation ─────────────────────────────────────────────

interface ResetPasswordBody {
  email: string;
}

function validateBody(body: unknown): { ok: true; data: ResetPasswordBody } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Cuerpo de la solicitud inválido.' };
  }

  const { email } = body as Record<string, unknown>;

  if (!email || typeof email !== 'string') {
    return { ok: false, error: 'El correo electrónico es obligatorio.' };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { ok: false, error: 'Ingresa un correo electrónico válido.' };
  }

  return { ok: true, data: { email: email.trim().toLowerCase() } };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = validateBody(body);

    if (!validation.ok) {
      return NextResponse.json(
        { success: false, error: (validation as { ok: false; error: string }).error },
        { status: 400 }
      );
    }

    const { email } = (validation as { ok: true; data: ResetPasswordBody }).data;

    // ─── Check Firebase Admin availability ─────────────────────────
    if (!adminAuth) {
      console.error('[Auth:ResetPassword] Firebase Admin no inicializado.');
      return NextResponse.json(
        { success: false, error: 'Servicio de recuperación no configurado.' },
        { status: 503 }
      );
    }

    // ─── Generate Password Reset Link ──────────────────────────────
    const resetLink = await adminAuth.generatePasswordResetLink(email, {
      url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}`,
      handleCodeInApp: true,
    });

    // In production, you would send this link via email using your preferred email service.
    // For now, we use Firebase's built-in email handler via the Identity Toolkit API.
    // The link is returned here for logging/testing purposes.

    console.log(`[Auth:ResetPassword] Reset link generated for ${email}`);

    // ─── Send via Firebase Identity Toolkit REST API ──────────────
    // This directly sends the password reset email using Firebase's email templates
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    if (!apiKey) {
      console.warn('[Auth:ResetPassword] NEXT_PUBLIC_FIREBASE_API_KEY not set — link generated but not sent via email.');
      return NextResponse.json({
        success: true,
        message: 'Se generó el enlace de restablecimiento. Configura la API key para envío automático por correo.',
        data: { resetLink },
      });
    }

    const identityToolkitResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: 'PASSWORD_RESET',
          email,
        }),
      }
    );

    if (!identityToolkitResponse.ok) {
      const errorData = await identityToolkitResponse.json().catch(() => null);
      const firebaseError = errorData?.error?.message || 'Error desconocido';

      // Handle common Firebase errors in Spanish
      if (firebaseError.includes('EMAIL_NOT_FOUND') || firebaseError.includes('USER_NOT_FOUND')) {
        return NextResponse.json(
          { success: false, error: 'No encontramos una cuenta con ese correo electrónico.' },
          { status: 404 }
        );
      }

      if (firebaseError.includes('TOO_MANY_ATTEMPTS')) {
        return NextResponse.json(
          { success: false, error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' },
          { status: 429 }
        );
      }

      console.error('[Auth:ResetPassword] Identity Toolkit error:', firebaseError);
      return NextResponse.json(
        { success: false, error: 'No se pudo enviar el correo de recuperación.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Se envió un correo de restablecimiento a tu bandeja de entrada. Revisa también la carpeta de spam.',
    });
  } catch (error) {
    console.error('[Auth:ResetPassword] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Error interno del servidor.' },
      { status: 500 }
    );
  }
}
