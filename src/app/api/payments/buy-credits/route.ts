import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStripe, copToCents, STRIPE_APP_URL } from '@/lib/stripe';
import { verifyRecaptcha } from '@/app/api/recaptcha/verify/route';
import { requireAuthAsync } from '@/lib/auth-guard';

/**
 * POST /api/payments/buy-credits
 *
 * Flujo A — Compra de Créditos (Eje 1 y Eje 2: Freelance & Jobs)
 *
 * Crea una Stripe Checkout Session para la compra de créditos.
 * Tras el pago exitoso (vía webhook), la billetera se actualiza.
 *
 * Body: { credits, amount, recaptchaToken }
 * Returns: { success, data: { checkoutUrl, sessionId } }
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthAsync(request);
    if (!auth.success) return auth.response;
    const userId = auth.user.userId;

    const body = await request.json();
    const { credits, amount, recaptchaToken } = body;

    // ── reCAPTCHA verification ──
    if (recaptchaToken) {
      const captchaResult = await verifyRecaptcha(recaptchaToken, 'BUY_CREDITS');
      if (!captchaResult.valid) {
        return NextResponse.json(
          { success: false, error: 'Actividad sospechosa detectada. Intenta de nuevo.', data: { blocked: true } },
          { status: 403 }
        );
      }
    }

    // ── Validation ──
    if (!credits || !amount || credits <= 0 || amount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Datos de compra inválidos. Se requiere créditos y monto.' },
        { status: 400 }
      );
    }

    // Validate credit packages
    const validPackages = [
      { credits: 5, price: 15000 },
      { credits: 10, price: 25000 },
      { credits: 25, price: 55000 },
      { credits: 50, price: 99000 },
    ];
    const pkg = validPackages.find((p) => p.credits === credits && p.price === amount);
    if (!pkg) {
      return NextResponse.json(
        { success: false, error: 'Paquete de créditos no válido.' },
        { status: 400 }
      );
    }

    // ── Ensure wallet exists ──
    let wallet = await db.wallet.findUnique({ where: { userId } });
    if (!wallet) {
      wallet = await db.wallet.create({ data: { userId } });
    }

    // ── Create Stripe Checkout Session ──
    const stripe = getStripe();

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'cop',
            unit_amount: copToCents(amount),
            product_data: {
              name: `ANBAY Créditos — Paquete ${credits}`,
              description: `${credits} créditos para servicios en ANBAY Servicios`,
              images: [],
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        userId,
        credits: String(credits),
        amount: String(amount),
        flow: 'CREDIT_PURCHASE',
        walletId: wallet.id,
      },
      success_url: `${STRIPE_APP_URL}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${STRIPE_APP_URL}/?payment=cancelled`,
      locale: 'es',
    });

    // ── Create Payment record ──
    await db.payment.create({
      data: {
        userId,
        stripePaymentIntentId: session.payment_intent as string,
        stripeCheckoutSessionId: session.id,
        amount,
        currency: 'cop',
        status: 'PENDING',
        flow: 'CREDIT_PURCHASE',
        walletId: wallet.id,
        creditsAmount: credits,
        metadata: JSON.stringify({ credits, packagePrice: amount }),
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        checkoutUrl: session.url,
        sessionId: session.id,
      },
      message: `Sesión de pago creada para ${credits} créditos.`,
    });
  } catch (error: unknown) {
    console.error('[Payments:BuyCredits] Error:', error);

    const stripeError = error as { type?: string; message?: string };
    if (stripeError.type === 'StripeAuthenticationError') {
      return NextResponse.json(
        { success: false, error: 'Error de autenticación con la pasarela de pagos.' },
        { status: 502 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Error interno del servidor al procesar el pago.' },
      { status: 500 }
    );
  }
}
