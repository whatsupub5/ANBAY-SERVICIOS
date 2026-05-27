/**
 * ANBAY Servicios — Core module facade
 *
 * Central export point for foundational runtime services.
 * Existing imports continue working; this file standardizes the
 * architecture so /src/core exists as a canonical entrypoint.
 */

export { app, auth } from '@/config/firebase';
export { adminAuth } from '@/lib/firebase-admin';
export * as dataConnectClient from '@/lib/dataconnect/client';
export * as dataConnectOperations from '@/lib/dataconnect/operations';
export * from '@/lib/dataconnect/client';
export * from '@/lib/dataconnect/operations';
