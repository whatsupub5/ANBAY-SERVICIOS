import { NextResponse } from "next/server";

/**
 * GET /api/push/vapid-key
 *
 * Returns the VAPID public key to the client for push subscription.
 * The client needs this key to register for push notifications.
 */
export async function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;

  if (!publicKey) {
    return NextResponse.json(
      { success: false, error: "VAPID_PUBLIC_KEY no configurada en el servidor." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    data: { publicKey },
  });
}
