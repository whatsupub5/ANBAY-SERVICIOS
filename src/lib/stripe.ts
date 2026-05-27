import Stripe from 'stripe';

/**
 * Stripe Client Singleton — ANBAY Servicios
 *
 * Test mode only. All amounts in cents (smallest currency unit).
 * Currency: COP (Colombian Pesos) — Stripe requires amounts in cents.
 * In Stripe, COP has no decimals, so COP $25,000 = 25000 cents.
 */

let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      throw new Error('[Stripe] STRIPE_SECRET_KEY no configurada en .env');
    }
    _stripe = new Stripe(secretKey, {
      apiVersion: '2026-04-22.dahlia' as any,
      typescript: true,
    });
  }
  return _stripe;
}

/**
 * Convert COP amount (e.g. 25000) to Stripe cents.
 * COP has no decimals, so 1 COP = 1 cent in Stripe.
 */
export function copToCents(cop: number): number {
  return Math.round(cop);
}

/**
 * Convert Stripe cents back to COP.
 */
export function centsToCop(cents: number): number {
  return cents;
}

/** Supported payment flow types */
export type PaymentFlow = 'CREDIT_PURCHASE' | 'ESCROW_HOLD' | 'ESCROW_RELEASE';

/** Payment status lifecycle */
export type PaymentStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';

/** ANBAY app base URL for Stripe redirects */
export const STRIPE_APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
