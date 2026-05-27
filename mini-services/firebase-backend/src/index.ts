/**
 * ANBAY Servicios — Firebase Cloud Functions v2
 * ============================================================================
 * Entry point principal. Registra todas las Cloud Functions del backend.
 * 
 * Arquitectura:
 *   FASE 1: OCR (Vision API) + KYC
 *   FASE 2: Geohashes + Queries geoespaciales
 *   FASE 3: IA clasificación + Matching
 *   FASE 4: Escrow + Wallet + Pagos
 * ============================================================================
 */

// ─── Auth (Phase 1): Firebase Auth triggers ──────────────────────────────────
// No exportamos wrappers — los triggers se registran directamente en los módulos.
import './auth/phoneAuth';

// ─── KYC (Phase 1): OCR con Google Cloud Vision ─────────────────────────────
import './kyc/ocrTrigger';

// ─── Geo (Phase 2): Geohash indexing + nearby queries ────────────────────────
import './geo/locationIndexer';
import './geo/nearbyQuery';

// ─── AI (Phase 3): Category classification + matching ───────────────────────
import './ai/categoryClassifier';
import './ai/requestMatcher';

// ─── Wallet (Phase 4): Escrow + transactions ───────────────────────────────
// Las funciones callable se registran en escrowManager.ts
import './wallet/escrowManager';
