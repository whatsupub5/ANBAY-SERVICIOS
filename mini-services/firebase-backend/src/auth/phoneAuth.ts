/**
 * ANBAY Servicios — Firebase Auth: Phone + SSO
 *
 * Cloud Functions que reaccionan a eventos de autenticación.
 * Al crear un usuario nuevo, crea su documento en /users/{uid}.
 * Al verificar el teléfono, actualiza phoneVerified = true.
 */

import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';
import { COLLECTIONS } from '../types';
import type { UserDocument, UserRole } from '../types';

const REGION = 'southamerica-east1';

/**
 * Trigger: Se ejecuta cuando un usuario es creado en Firebase Auth.
 * Crea el documento /users/{uid} con datos por defecto.
 */
export const onUserCreated = functions.auth
  .user()
  .onCreate(async (user) => {
    const db = admin.firestore();
    const userRef = db.collection(COLLECTIONS.USERS).doc(user.uid);

    // Check if document already exists
    const existing = await userRef.get();
    if (existing.exists) {
      console.log(`[Auth] User document already exists: ${user.uid}`);
      return;
    }

    const now = admin.firestore.FieldValue.serverTimestamp();

    const newUser: Partial<UserDocument> = {
      id: user.uid,
      email: user.email || undefined,
      phone: user.phoneNumber || '',
      phoneVerified: !!user.phoneNumber,
      name: user.displayName || '',
      displayName: user.displayName || '',
      avatarUrl: user.photoURL || undefined,
      role: 'CLIENT' as UserRole,
      isVerified: false,
      isActive: true,
      stats: {
        totalJobs: 0,
        totalServices: 0,
        rating: 0,
        reviewCount: 0,
      },
      kyc: {
        status: 'NOT_STARTED',
      },
      createdAt: now as any,
      updatedAt: now as any,
    };

    await userRef.set(newUser);
    console.log(`[Auth] Created user document: ${user.uid}`);

    // Create empty wallet
    const walletRef = userRef.collection('wallet').doc('main');
    await walletRef.set({
      id: 'main',
      userId: user.uid,
      balance: 0,
      escrowHeld: 0,
      totalEarned: 0,
      totalSpent: 0,
      createdAt: now as any,
      updatedAt: now as any,
    });
    console.log(`[Auth] Created wallet for: ${user.uid}`);
  });

/**
 * Trigger: Se ejecuta cuando se elimina un usuario de Firebase Auth.
 * Marca el documento como inactivo (soft delete).
 */
export const onUserDeleted = functions.auth
  .user()
  .onDelete(async (user) => {
    const db = admin.firestore();
    await db.collection(COLLECTIONS.USERS).doc(user.uid).update({
      isActive: false,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`[Auth] Soft-deleted user: ${user.uid}`);
  });
