import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuthAsync } from "@/lib/auth-guard";

/**
 * POST /api/wallet/credits
 * Add credits to user's wallet (internal/admin use or bonus system).
 * Requires JWT authentication.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const body = await request.json();
    const { amount, description } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { success: false, error: "El monto debe ser mayor a 0." },
        { status: 400 }
      );
    }

    const result = await db.$transaction(async (tx) => {
      let wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet) {
        wallet = await tx.wallet.create({ data: { userId } });
      }

      const updated = await tx.wallet.update({
        where: { userId },
        data: {
          balance: { increment: amount },
          totalEarned: { increment: amount },
        },
      });

      const transaction = await tx.creditTransaction.create({
        data: {
          walletId: updated.id,
          type: "CREDIT_PURCHASE",
          amount,
          description: description || `Recarga de ${amount} créditos`,
        },
      });

      return { wallet: updated, transaction };
    });

    return NextResponse.json({
      success: true,
      data: {
        balance: result.wallet.balance,
        totalEarned: result.wallet.totalEarned,
        amountAdded: amount,
      },
      message: `${amount} créditos añadidos exitosamente.`,
    });
  } catch (error) {
    console.error("[Wallet:Credits] Error:", error);
    return NextResponse.json(
      { success: false, error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
