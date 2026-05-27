/**
 * ============================================================================
 * ANBAY Servicios — Firebase Admin SDK Configuration
 * ============================================================================
 *
 * Server-side singleton for Firebase Admin services.
 * Used in API routes for:
 *   - Verifying Firebase ID tokens (Google Sign-in)
 *   - Managing Firebase Auth users
 *   - Sending password reset emails
 *
 * ⚠️ ONLY import this in API routes or server-side code.
 * NEVER import in client components — use config/firebase.ts instead.
 *
 * Required environment variables (from .env):
 *   FIREBASE_PROJECT_ID
 *   FIREBASE_CLIENT_EMAIL
 *   FIREBASE_PRIVATE_KEY
 *   NEXT_PUBLIC_FIREBASE_API_KEY
 * ============================================================================
 */

import { initializeApp, cert, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// ─── Validation ─────────────────────────────────────────────────────────────

const projectId = process.env.FIREBASE_PROJECT_ID || 'anbay-servicios';
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || '';
const privateKey = process.env.FIREBASE_PRIVATE_KEY || '';

const hasCredentials = clientEmail && privateKey && !clientEmail.includes('aqui');

// ─── App Singleton ───────────────────────────────────────────────────────────

let adminApp;

if (getApps().length === 0 && hasCredentials) {
  adminApp = initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    }),
  });
} else if (getApps().length > 0) {
  adminApp = getApp();
}

// ─── Auth Admin Singleton ───────────────────────────────────────────────────

const adminAuth = adminApp ? getAuth(adminApp) : null;

// ─── Exports ────────────────────────────────────────────────────────────────

export { adminAuth };
