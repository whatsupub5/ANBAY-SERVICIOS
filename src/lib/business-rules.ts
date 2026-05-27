/**
 * ============================================================================
 * ANBAY Servicios — Business Rules Engine (Core Logic)
 * ============================================================================
 *
 * INMUTABLE business rules for the 3 business axes.
 * These functions encode the core business logic that MUST be
 * respected by all API routes and Cloud Functions.
 *
 * Reference: ARCHITECTURE.md Section 6
 * ============================================================================
 */

import type {
  ServiceRequestDocument,
  BidDocument,
  FreelancerProfileDocument,
  EscrowDocument,
} from '@/types/firestore-schema';
import { BIDDING_RULES, RANKING_WEIGHTS } from '@/types/firestore-schema';

// ============================================================================
// Eje 3 — Bidding Rules (Licitación)
// ============================================================================

/**
 * Check if a service request can accept more bids.
 *
 * IMMUTABLE RULE: A request closes bidding when currentBidCount >= maxBids.
 * The maxBids range is [3, 5].
 *
 * @param request - The service request document
 * @returns true if more bids can be submitted
 */
export function canAcceptMoreBids(request: ServiceRequestDocument): boolean {
  return request.currentBidCount < request.maxBids;
}

/**
 * Determine if bidding should be auto-closed.
 *
 * @param request - The service request document
 * @returns true if bidding should be closed
 */
export function shouldCloseBidding(request: ServiceRequestDocument): boolean {
  return request.currentBidCount >= request.maxBids;
}

/**
 * Validate that maxBids is within the allowed range.
 *
 * @param maxBids - The requested max bids value
 * @returns true if valid
 */
export function isValidMaxBids(maxBids: number): boolean {
  return (
    Number.isInteger(maxBids) &&
    maxBids >= BIDDING_RULES.MIN_BID_LIMIT &&
    maxBids <= BIDDING_RULES.MAX_BID_LIMIT
  );
}

/**
 * Validate that a bid amount is positive.
 *
 * @param amount - The bid amount in USD equivalent
 * @returns true if valid
 */
export function isValidBidAmount(amount: number): boolean {
  return typeof amount === 'number' && amount > 0 && isFinite(amount);
}

/**
 * Validate that a freelancer can place a bid.
 *
 * Rules:
 *   - Request must be in BIDDING or OPEN status
 *   - Bidding must not be closed
 *   - Freelancer must not have already bid
 *   - Freelancer must be AVAILABLE
 *
 * @param request - The service request
 * @param existingBids - Existing bids on the request
 * @param freelancerId - The freelancer attempting to bid
 * @param freelancerAvailability - The freelancer's availability status
 * @returns Object with valid flag and reason if invalid
 */
export function canPlaceBid(
  request: ServiceRequestDocument,
  existingBids: BidDocument[],
  freelancerId: string,
  freelancerAvailability: string
): { valid: boolean; reason?: string } {
  // Check request status
  if (request.status !== 'OPEN' && request.status !== 'BIDDING') {
    return { valid: false, reason: 'Esta solicitud ya no acepta cotizaciones.' };
  }

  // Check bidding limit
  if (!canAcceptMoreBids(request)) {
    return { valid: false, reason: 'Se alcanzó el límite máximo de cotizaciones.' };
  }

  // Check for duplicate bid
  const alreadyBid = existingBids.some(
    (b) => b.freelancerId === freelancerId && b.status !== 'WITHDRAWN'
  );
  if (alreadyBid) {
    return { valid: false, reason: 'Ya has enviado una cotización para esta solicitud.' };
  }

  // Check freelancer availability
  if (freelancerAvailability !== 'AVAILABLE') {
    return { valid: false, reason: 'Debes estar disponible para cotizar.' };
  }

  return { valid: true };
}

// ============================================================================
// Ghosting Policy (Cron Job)
// ============================================================================

/**
 * Calculate the ghosting cutoff timestamp.
 * If a client doesn't interact for this duration after a bid is placed,
 * the freelancer's credit should be refunded.
 *
 * @returns ISO 8601 timestamp string for the cutoff
 */
export function getGhostingCutoffTimestamp(): string {
  const cutoff = new Date(
    Date.now() - BIDDING_RULES.GHOSTING_HOURS * 60 * 60 * 1000
  );
  return cutoff.toISOString();
}

/**
 * Check if a bid is eligible for ghosting refund.
 *
 * @param bid - The bid document
 * @param cutoffTimestamp - ISO 8601 cutoff timestamp
 * @returns true if the bid qualifies for ghosting refund
 */
export function isEligibleForGhostingRefund(
  bid: BidDocument,
  cutoffTimestamp: string
): boolean {
  return (
    bid.status === 'PENDING' &&
    new Date(bid.createdAt) < new Date(cutoffTimestamp)
  );
}

// ============================================================================
// Escrow + QR Payment Flow
// ============================================================================

/**
 * Generate a unique QR code for escrow release.
 * Format: ANBAY-{escrowId}-{timestampBase36}{randomBase36}
 *
 * @param escrowId - The escrow document ID
 * @returns QR code string
 */
export function generateEscrowQRCode(escrowId: string): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `ANBAY-${escrowId}-${timestamp}${random}`;
}

/**
 * Validate an escrow QR code format.
 *
 * @param qrCode - The QR code string to validate
 * @returns true if format is valid
 */
export function isValidEscrowQRCode(qrCode: string): boolean {
  return /^ANBAY-[a-zA-Z0-9]{4,}-[A-Z0-9]{6,}$/.test(qrCode);
}

/**
 * Check if an escrow can be released.
 *
 * Rules:
 *   - Escrow must be in HELD status
 *   - The scanning freelancer must match the escrow's freelancerId
 *   - QR must not be expired
 *
 * @param escrow - The escrow document
 * @param scannerFreelancerId - The ID of the freelancer scanning
 * @returns Object with canRelease flag and reason if not
 */
export function canReleaseEscrow(
  escrow: EscrowDocument,
  scannerFreelancerId: string
): { canRelease: boolean; reason?: string } {
  if (escrow.status !== 'HELD') {
    return { canRelease: false, reason: 'Este pago ya fue liberado o reembolsado.' };
  }

  if (escrow.freelancerId !== scannerFreelancerId) {
    return { canRelease: false, reason: 'Este código QR no corresponde a tu perfil.' };
  }

  if (escrow.qrExpiresAt && new Date(escrow.qrExpiresAt) < new Date()) {
    return { canRelease: false, reason: 'El código QR ha expirado.' };
  }

  return { canRelease: true };
}

// ============================================================================
// Ranking Algorithm
// ============================================================================

/**
 * Ranking factors for search results.
 */
export interface RankingFactors {
  /** Distance in km from searcher to freelancer */
  distanceKm: number;
  /** Whether the freelancer has KYC biometric verification */
  kycVerified: boolean;
  /** Chat response rate (0.0 - 1.0) */
  responseRate: number;
  /** Star rating average (0.0 - 5.0) */
  rating: number;
}

/**
 * Calculate ranking score for a freelancer in search results.
 * LOWER score = BETTER position (ascending sort).
 *
 * Priority weights (highest to lowest):
 *   1. Distance (Geohash) — weight 10x
 *   2. KYC Biometric Badge — penalty 50 points if missing
 *   3. Chat response rate — weight 30x
 *   4. Star rating — weight 5x
 *
 * @param factors - Ranking input factors
 * @returns Numeric score (lower = better position)
 */
export function calculateRankingScore(factors: RankingFactors): number {
  const distanceScore = factors.distanceKm * RANKING_WEIGHTS.DISTANCE;
  const kycScore = factors.kycVerified ? 0 : RANKING_WEIGHTS.KYC_PENALTY;
  const responseScore =
    (1 - Math.min(Math.max(factors.responseRate, 0), 1)) *
    RANKING_WEIGHTS.RESPONSE_RATE;
  const ratingScore =
    (5 - Math.min(Math.max(factors.rating, 0), 5)) *
    RANKING_WEIGHTS.RATING;

  return distanceScore + kycScore + responseScore + ratingScore;
}

/**
 * Sort an array of items by ranking score.
 *
 * @param items - Array of items with their ranking factors
 * @returns Sorted array (best position first)
 */
export function sortByRanking<T extends { id: string }>(
  items: Array<T & { factors: RankingFactors }>
): Array<T & { factors: RankingFactors; score: number }> {
  return items
    .map((item) => ({
      ...item,
      score: calculateRankingScore(item.factors),
    }))
    .sort((a, b) => a.score - b.score);
}

// ============================================================================
// Budget Validation
// ============================================================================

/**
 * Validate a budget range for a service request.
 *
 * @param budgetMin - Minimum budget (USD)
 * @param budgetMax - Maximum budget (USD)
 * @returns Object with valid flag and reason if invalid
 */
export function isValidBudget(
  budgetMin?: number,
  budgetMax?: number
): { valid: boolean; reason?: string } {
  if (budgetMin !== undefined && budgetMin < 0) {
    return { valid: false, reason: 'El presupuesto mínimo no puede ser negativo.' };
  }

  if (budgetMax !== undefined && budgetMax < 0) {
    return { valid: false, reason: 'El presupuesto máximo no puede ser negativo.' };
  }

  if (
    budgetMin !== undefined &&
    budgetMax !== undefined &&
    budgetMin > budgetMax
  ) {
    return {
      valid: false,
      reason: 'El presupuesto mínimo no puede ser mayor al máximo.',
    };
  }

  return { valid: true };
}

// ============================================================================
// Urgency Validation
// ============================================================================

/**
 * Get the allowed urgency levels for service requests.
 */
export const ALLOWED_URGENCY_LEVELS = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;

/**
 * Validate an urgency level.
 */
export function isValidUrgency(
  urgency: string
): urgency is (typeof ALLOWED_URGENCY_LEVELS)[number] {
  return (ALLOWED_URGENCY_LEVELS as readonly string[]).includes(urgency);
}
