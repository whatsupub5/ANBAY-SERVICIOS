import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync } from "@/lib/auth-guard";

interface PushSubscriptionJSON {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  expirationTime?: number | null;
}

/**
 * POST /api/push/subscribe — Register push subscription. Requires JWT auth.
 * DELETE /api/push/subscribe — Remove push subscription. Requires JWT auth.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const body = await request.json();
    const { subscription } = body as { subscription: PushSubscriptionJSON };

    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return NextResponse.json({ success: false, error: "Suscripción push inválida." }, { status: 400 });
    }

    await db.user.update({
      where: { id: userId },
      data: {
        pushEndpoint: subscription.endpoint,
        pushP256dh: subscription.keys.p256dh,
        pushAuth: subscription.keys.auth,
      },
    });

    console.log(`[Push] Subscription registered for user ${userId}`);
    return NextResponse.json({ success: true, message: "Notificaciones push activadas correctamente." });
  } catch (error) {
    console.error("[Push:Subscribe] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    await db.user.update({
      where: { id: userId },
      data: { pushEndpoint: null, pushP256dh: null, pushAuth: null },
    });

    console.log(`[Push] Subscription removed for user ${userId}`);
    return NextResponse.json({ success: true, message: "Notificaciones push desactivadas." });
  } catch (error) {
    console.error("[Push:Unsubscribe] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
