import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync } from "@/lib/auth-guard";

/**
 * GET /api/wallet — Auth required. Uses userId from JWT token.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;

    const wallet = await db.wallet.findUnique({
      where: { userId: auth.user.userId },
      include: {
        transactions: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });

    if (!wallet) {
      return NextResponse.json({ success: false, error: "Billetera no encontrada." }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: wallet });
  } catch (error) {
    console.error("[Wallet:Get] Error:", error);
    return NextResponse.json({ success: false, error: "Error interno del servidor." }, { status: 500 });
  }
}
