import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { signAccessToken, signRefreshToken } from '@/lib/auth';
import { adminAuth } from '@/core';

/**
 * POST /api/auth/google
 *
 * Google Sign-in flow:
 * 1. Client signs in with GoogleAuthProvider → gets Firebase ID token
 * 2. Client sends ID token to this endpoint
 * 3. Server verifies token with Firebase Admin
 * 4. Server finds or creates user in Prisma DB
 * 5. Server issues our JWT access + refresh tokens
 *
 * Request body: { idToken: string }
 * Response: { success: true, data: { accessToken, refreshToken, user, ... } }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { idToken } = body;

    if (!idToken || typeof idToken !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Token de Google no proporcionado.' },
        { status: 400 }
      );
    }

    // ─── Verify Firebase ID Token ──────────────────────────────────
    if (!adminAuth) {
      console.error('[Auth:Google] Firebase Admin no inicializado. Verifica FIREBASE_CLIENT_EMAIL y FIREBASE_PRIVATE_KEY.');
      return NextResponse.json(
        { success: false, error: 'Servicio de autenticación no configurado.' },
        { status: 503 }
      );
    }

    const decodedToken = await adminAuth.verifyIdToken(idToken, true);
    const { uid, email, name, picture } = decodedToken;

    if (!email) {
      return NextResponse.json(
        { success: false, error: 'No se pudo obtener el correo de Google.' },
        { status: 400 }
      );
    }

    // ─── Find or Create User in Prisma ─────────────────────────────
    const normalizedEmail = email.toLowerCase();
    let user = await db.user.findUnique({
      where: { email: normalizedEmail },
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
      // First time signing in with Google → create account
      const displayName = name || normalizedEmail.split('@')[0];

      user = await db.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            email: normalizedEmail,
            password: '', // No password for Google-authenticated users
            name: displayName,
            phone: null,
            avatarUrl: picture || null,
            role: 'CLIENT',
            firebaseUid: uid,
            authProvider: 'GOOGLE',
          },
        });

        // Create wallet
        await tx.wallet.create({ data: { userId: newUser.id } });

        return tx.user.findUnique({
          where: { id: newUser.id },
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
      });

      console.log(`[Auth:Google] Nuevo usuario creado vía Google: ${normalizedEmail}`);
    } else {
      // Existing user — update Firebase UID if missing
      if (!user.firebaseUid) {
        await db.user.update({
          where: { id: user.id },
          data: { firebaseUid: uid, authProvider: 'GOOGLE' },
        });
      }
      // Update avatar from Google if not set
      if (!user.avatarUrl && picture) {
        await db.user.update({
          where: { id: user.id },
          data: { avatarUrl: picture },
        });
      }
    }

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Error al crear el usuario.' },
        { status: 500 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { success: false, error: 'Cuenta desactivada. Contacta soporte.' },
        { status: 403 }
      );
    }

    // ─── Issue JWT Tokens ──────────────────────────────────────────
    const tokenPayload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = await signAccessToken(tokenPayload);
    const refreshToken = await signRefreshToken(tokenPayload);

    // Fetch summary stats
    const [unreadCount, activeTickets] = await Promise.all([
      db.notification.count({ where: { userId: user.id, isRead: false } }),
      db.serviceTicket.count({
        where: {
          clientId: user.id,
          status: { in: ['OPEN', 'BIDDING_CLOSED', 'AWARDED', 'IN_PROGRESS'] },
        },
      }),
    ]);

    let pendingBids = 0;
    if (user.role === 'FREELANCE') {
      pendingBids = await db.bid.count({
        where: { freelancerId: user.id, status: 'PENDING' },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        expiresIn: 86400,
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
    console.error('[Auth:Google] Error:', error);

    if (error instanceof Error && error.message.includes('id-token-expired')) {
      return NextResponse.json(
        { success: false, error: 'La sesión de Google expiró. Intenta de nuevo.' },
        { status: 401 }
      );
    }

    if (error instanceof Error && error.message.includes('TOKEN_EXPIRED')) {
      return NextResponse.json(
        { success: false, error: 'La sesión de Google expiró. Intenta de nuevo.' },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Error interno del servidor.' },
      { status: 500 }
    );
  }
}
