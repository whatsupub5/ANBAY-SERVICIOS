import * as admin from 'firebase-admin';

// Singleton pattern — only initialize once per Cloud Function cold start
let app: admin.app.App | undefined;

export function getAdminApp(): admin.app.App {
  if (!app) {
    app = admin.initializeApp({
      credential: admin.credential.applicationDefault(),
      storageBucket: process.env.STORAGE_BUCKET || 'anbay-servicios.firebasestorage.app',
    });
  }
  return app;
}

export function getFirestore(): admin.firestore.Firestore {
  return getAdminApp().firestore();
}

export function getStorage(): admin.storage.Storage {
  return getAdminApp().storage();
}

export function getAuth(): admin.auth.Auth {
  return getAdminApp().auth();
}

export const db = admin.firestore;
export const FieldValue = admin.firestore.FieldValue;
export const Timestamp = admin.firestore.Timestamp;
