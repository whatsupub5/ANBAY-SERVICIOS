/**
 * ANBAY Servicios — Push Notification Sender (Utility) — Updated with Web Push
 *
 * Sends real web push notifications via VAPID + web-push library.
 * Falls back to Firestore-only storage if push subscription not available.
 *
 * Also saves all notifications to Firestore for in-app notification center.
 */

import * as admin from 'firebase-admin';
import { COLLECTIONS } from '../types';
import type { NotificationDocument } from '../types';

// Dynamic import of web-push (only available in Node.js runtime)
let webpush: typeof import('web-push').default | null = null;

async function getWebPush() {
  if (!webpush) {
    webpush = (await import('web-push')).default;
  }
  return webpush;
}

// Configure VAPID if available
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:admin@anbay.app';

async function configureVapid() {
  if (vapidPrivateKey) {
    const wp = await getWebPush();
    wp.setVapidDetails(vapidSubject, '' as unknown as string, vapidPrivateKey);
  }
}

// ─── Core: Send Web Push ────────────────────────────────────────────────────

interface PushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/**
 * Send a web push notification to a single push subscription.
 */
async function sendWebPush(
  subscription: PushSubscription,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<boolean> {
  if (!vapidPrivateKey) return false;

  try {
    const wp = await getWebPush();
    const payload = JSON.stringify({
      title,
      body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      data: data || {},
      url: data?.url || '/',
    });

    await wp.sendNotification(subscription, payload);
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[Push] Web push failed: ${msg}`);

    // If subscription expired, return false so caller can clean up
    if (msg.includes('410') || msg.includes('404') || msg.includes('expired')) {
      return false;
    }
    return false;
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Send a push notification to a user.
 * 1. Fetch push subscription from Firestore
 * 2. Send web push via VAPID
 * 3. Save notification to Firestore (always)
 */
export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<{ sent: boolean; method: string }> {
  await configureVapid();

  const db = admin.firestore();

  // Save notification to Firestore (always)
  const notifRef = db
    .collection(COLLECTIONS.USERS)
    .doc(userId)
    .collection('notifications')
    .doc();

  await notifRef.set({
    id: notifRef.id,
    userId,
    type: data?.type || 'GENERAL',
    title,
    body,
    data,
    isRead: false,
    createdAt: new Date().toISOString(),
  } as Partial<NotificationDocument>);

  // Try to send web push
  if (vapidPrivateKey) {
    try {
      const userDoc = await db.collection(COLLECTIONS.USERS).doc(userId).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        const endpoint = userData.pushEndpoint;
        const p256dh = userData.pushP256dh;
        const auth = userData.pushAuth;

        if (endpoint && p256dh && auth) {
          const sent = await sendWebPush({ endpoint, keys: { p256dh, auth } }, title, body, data);

          if (!sent) {
            // Subscription expired — clean it up
            await db.collection(COLLECTIONS.USERS).doc(userId).update({
              pushEndpoint: admin.firestore.FieldValue.delete(),
              pushP256dh: admin.firestore.FieldValue.delete(),
              pushAuth: admin.firestore.FieldValue.delete(),
            });
            console.log(`[Push] Cleaned expired subscription for ${userId}`);
          }

          return { sent, method: sent ? 'web_push' : 'db_only' };
        }
      }
    } catch (err) {
      console.warn(`[Push] Failed to send web push to ${userId}:`, err);
    }
  }

  return { sent: false, method: 'db_only' };
}

/**
 * Send push notifications to multiple users.
 */
export async function sendPushToMany(
  userIds: string[],
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<{ sent: number; db: number }> {
  let sent = 0;

  for (const userId of userIds) {
    const result = await sendPushToUser(userId, title, body, data);
    if (result.sent) sent++;
  }

  console.log(`[Push] Batch: ${sent} web push sent, ${userIds.length} saved to DB`);
  return { sent, db: userIds.length };
}

/**
 * Notify nearby freelancers about a new service request.
 */
export async function notifyNearbyFreelancers(
  freelancerIds: string[],
  requestId: string,
  requestTitle: string,
  categoryName: string,
): Promise<void> {
  await sendPushToMany(
    freelancerIds,
    '🔔 Nueva solicitud cerca de ti',
    `"${requestTitle}" — ${categoryName}`,
    {
      type: 'NEW_REQUEST',
      requestId,
      screen: 'request',
    },
  );
}

/**
 * Notify client about a new bid on their request.
 */
export async function notifyClientNewBid(
  clientId: string,
  requestId: string,
  freelancerName: string,
  amount: number,
): Promise<void> {
  await sendPushToUser(
    clientId,
    '📩 Nueva cotización recibida',
    `${freelancerName} te ofrece $${amount.toLocaleString('es-CO')} por tu solicitud`,
    {
      type: 'BID_RECEIVED',
      requestId,
      screen: 'request',
    },
  );
}

/**
 * Notify freelancer that their bid was accepted.
 */
export async function notifyFreelancerBidAccepted(
  freelancerId: string,
  requestId: string,
  amount: number,
): Promise<void> {
  await sendPushToUser(
    freelancerId,
    '✅ ¡Cotización aceptada!',
    `Tu oferta de $${amount.toLocaleString('es-CO')} fue seleccionada. Escanea el QR al completar el servicio.`,
    {
      type: 'BID_ACCEPTED',
      requestId,
      screen: 'request',
    },
  );
}

/**
 * Notify user about KYC status update.
 */
export async function notifyKYCStatus(
  userId: string,
  status: string,
  message: string,
): Promise<void> {
  const title = status === 'APPROVED'
    ? '✅ Verificación aprobada'
    : status === 'REJECTED'
      ? '❌ Verificación rechazada'
      : '⏳ Verificación en proceso';

  await sendPushToUser(
    userId,
    title,
    message,
    {
      type: 'KYC_STATUS',
      status,
      screen: 'profile',
    },
  );
}
