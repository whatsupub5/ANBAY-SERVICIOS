import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, signAccessToken, signRefreshToken } from "@/lib/auth";
import { validateBody, registerSchema } from "@/schemas";
import { verifyRecaptcha } from "@/app/api/recaptcha/verify/route";

/**
 * POST /api/auth/register
 * Registro con bcrypt + JWT + reCAPTCHA Enterprise
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Zod validation
    const validation = validateBody(registerSchema, body);
    if (!validation.ok) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const { email, password, name, phone, role, recaptchaToken } = validation.data;

    // reCAPTCHA Enterprise verification
    if (recaptchaToken) {
      const captchaResult = await verifyRecaptcha(recaptchaToken, "REGISTER");
      if (!captchaResult.valid) {
        return NextResponse.json(
          {
            success: false,
            error: "Actividad sospechosa detectada. Tu registro fue bloqueado por seguridad.",
            data: { blocked: true, score: captchaResult.score, reasons: captchaResult.reasons },
          },
          { status: 403 }
        );
      }
    }

    // Check if user already exists
    const existingUser = await db.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      return NextResponse.json(
        { success: false, error: "Este correo electrónico ya está registrado." },
        { status: 409 }
      );
    }

    // Hash password with bcrypt
    const hashedPassword = await hashPassword(password);

    // Create user + profile + wallet in a single transaction
    const user = await db.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email: email.toLowerCase(),
          password: hashedPassword,
          name,
          phone: phone || null,
          role,
        },
      });

      // Create role-specific profile
      if (role === "FREELANCE") {
        await tx.freelancerProfile.create({
          data: { userId: newUser.id, skills: JSON.stringify([]) },
        });
      }
      if (role === "CORPORATE") {
        await tx.corporateProfile.create({
          data: { userId: newUser.id, companyName: name },
        });
      }

      // Create wallet
      await tx.wallet.create({ data: { userId: newUser.id } });

      return newUser;
    });

    // Generate JWT tokens
    const tokenPayload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = await signAccessToken(tokenPayload);
    const refreshToken = await signRefreshToken(tokenPayload);

    return NextResponse.json(
      {
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            isVerified: user.isVerified,
            createdAt: user.createdAt,
          },
          accessToken,
          refreshToken,
        },
        message: "Usuario registrado exitosamente.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Auth:Register] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
