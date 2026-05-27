import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import webpush from "web-push";

/**
 * POST /api/push/send
 *
 * Sends a web push notification to one or more users.
 * Uses the VAPID private key to sign the notification.
 *
 * Body: { userIds: string[], title: string, body: string, data?: Record<string, string> }
 *
 * This is called by other backend flows (ticket creation, bid acceptance, etc.)
 * to send real push notifications to users who have subscribed.
 */

// Configure web-push with VAPID keys
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
const vapidSubject = process.env.VAPID_SUBJECT || "mailto:admin@anbay.app";

let vapidConfigured = false;

try {
  if (vapidPrivateKey && vapidPublicKey) {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    vapidConfigured = true;
    console.log("[Push:Send] VAPID configured successfully");
  }
} catch (err) {
  console.warn("[Push:Send] VAPID configuration failed (push will use DB-only mode):", 
    err instanceof Error ? err.message : err);
}

interface SendPushBody {
  userIds: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
  icon?: string;
  badge?: string;
}

export async function POST(request: NextRequest) {
  try {
    // Auth required: push/send is a server-to-server endpoint
    const authHeader = request.headers.get("authorization");
    const internalSecret = request.headers.get("x-internal-secret");
    if (!authHeader && internalSecret !== process.env.INTERNAL_SERVICE_SECRET) {
      return NextResponse.json(
        { success: false, error: "Acceso denegado. Endpoint solo para servicios internos." },
        { status: 403 }
      );
    }

    const body: SendPushBody = await request.json();
    const { userIds, title, body: pushBody, data, icon, badge } = body;

    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "userIds es obligatorio (array)." },
        { status: 400 }
      );
    }

    if (!title || !pushBody) {
      return NextResponse.json(
        { success: false, error: "title y body son obligatorios." },
        { status: 400 }
      );
    }

    if (!vapidConfigured) {
      console.warn("[Push:Send] VAPID not configured, saving notification to DB only");
      // Save to DB without sending push
      await saveNotificationsToDB(userIds, title, pushBody, data);
      return NextResponse.json({
        success: true,
        data: { sent: 0, failed: 0, saved: userIds.length },
        message: "VAPID no configurada. Notificaciones guardadas en base de datos.",
      });
    }

    // Fetch all users with push subscriptions
    const users = await db.user.findMany({
      where: {
        id: { in: userIds },
        pushEndpoint: { not: null },
      },
      select: {
        id: true,
        pushEndpoint: true,
        pushP256dh: true,
        pushAuth: true,
      },
    });

    if (users.length === 0) {
      // No push subscriptions found — save to DB only
      await saveNotificationsToDB(userIds, title, pushBody, data);
      return NextResponse.json({
        success: true,
        data: { sent: 0, failed: 0, saved: userIds.length },
        message: "Sin suscripciones push activas. Notificaciones guardadas en DB.",
      });
    }

    const payload = JSON.stringify({
      title,
      body: pushBody,
      icon: icon || "/icon-192x192.png",
      badge: badge || "/icon-72x72.png",
      data: data || {},
      url: data?.url || "/",
    });

    let sent = 0;
    let failed = 0;
    const expiredSubscriptions: string[] = [];

    for (const user of users) {
      if (!user.pushEndpoint || !user.pushP256dh || !user.pushAuth) continue;

      try {
        const subscription = {
          endpoint: user.pushEndpoint,
          keys: {
            p256dh: user.pushP256dh,
            auth: user.pushAuth,
          },
        };

        await webpush.sendNotification(subscription, payload);
        sent++;
        console.log(`[Push:Send] ✅ Sent to user ${user.id}: "${title}"`);
      } catch (error: unknown) {
        failed++;
        const errMsg = error instanceof Error ? error.message : String(error);

        // If subscription expired, clean it up
        if (errMsg.includes("410") || errMsg.includes("404") || errMsg.includes("expired")) {
          expiredSubscriptions.push(user.id);
          console.warn(`[Push:Send] Subscription expired for user ${user.id}`);
        } else {
          console.error(`[Push:Send] Failed for user ${user.id}:`, errMsg);
        }
      }
    }

    // Clean up expired subscriptions
    if (expiredSubscriptions.length > 0) {
      await db.user.updateMany({
        where: { id: { in: expiredSubscriptions } },
        data: {
          pushEndpoint: null,
          pushP256dh: null,
          pushAuth: null,
        },
      });
      console.log(`[Push:Send] Cleaned up ${expiredSubscriptions.length} expired subscriptions`);
    }

    // Always save to DB as well
    await saveNotificationsToDB(userIds, title, pushBody, data);

    return NextResponse.json({
      success: true,
      data: { sent, failed, saved: userIds.length, expiredCleaned: expiredSubscriptions.length },
      message: `Push: ${sent} enviadas, ${failed} fallidas. DB: ${userIds.length} guardadas.`,
    });
  } catch (error) {
    console.error("[Push:Send] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}

// ─── Helper: Save notification to database ──────────────────────────────────

async function saveNotificationsToDB(
  userIds: string[],
  title: string,
  body: string,
  data?: Record<string, string>
): Promise<void> {
  for (const userId of userIds) {
    try {
      await db.notification.create({
        data: {
          userId,
          type: data?.type || "GENERAL",
          title,
          message: body,
          data: data ? JSON.stringify(data) : null,
          isRead: false,
        },
      });
    } catch (dbErr) {
      console.warn(`[Push:Send] Failed to save notification for ${userId}:`, dbErr);
    }
  }
}
