/**
 * ============================================================================
 * ANBAY Servicios — Firebase Client SDK Configuration
 * ============================================================================
 *
 * Singleton initialization for Firebase Auth (client-side).
 * Used for:
 *   - GoogleAuthProvider (Sign in with Google)
 *   - sendPasswordResetEmail (Password recovery)
 *   - createUserWithEmailAndPassword (Dual-write during registration)
 *
 * ⚠️ ONLY import this in 'use client' components or client-side hooks.
 * NEVER import in API routes or server code — use firebase-admin.ts instead.
 *
 * Required NEXT_PUBLIC_ environment variables:
 *   NEXT_PUBLIC_FIREBASE_API_KEY
 *   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
 *   NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
 *   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
 *   NEXT_PUBLIC_FIREBASE_APP_ID
 * ============================================================================
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';

// ─── Firebase Web App Configuration ─────────────────────────────────────────

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'anbay-servicios',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
};

// ─── App Singleton ───────────────────────────────────────────────────────────

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// ─── Auth Singleton ──────────────────────────────────────────────────────────

const auth = getAuth(app);

// Connect to emulator in development (optional)
if (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR === 'true') {
  try {
    connectAuthEmulator(auth, 'http://localhost:9099');
  } catch {
    // Emulator already connected — ignore
  }
}

export { app, auth };
