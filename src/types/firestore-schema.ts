/**
 * ============================================================================
 * ANBAY Servicios — Firestore Document Types (CANONICAL SCHEMA)
 * ============================================================================
 *
 * This file defines the IMMUTABLE TypeScript interfaces for ALL Firestore
 * collections and subcollections. Every document in the database must
 * implement its corresponding interface from this file.
 *
 * Rules:
 *   - No `any` types allowed.
 *   - All timestamps are ISO 8601 strings (not Date objects).
 *   - All monetary amounts are in USD equivalent.
 *   - All coordinates follow WGS84 (lat, lng).
 *
 * Reference: ARCHITECTURE.md Section 5
 * ============================================================================
 */

// ============================================================================
// Enumerations & Union Types
// ============================================================================

/** User roles — determines access level and available features */
export type UserRole = 'client' | 'freelancer' | 'company';

/** KYC verification status lifecycle */
export type KYCStatus = 'pending' | 'approved' | 'rejected';

/** Service request (Eje 3) lifecycle status */
export type RequestStatus =
  | 'DRAFT'
  | 'OPEN'
  | 'BIDDING'
  | 'BIDDING_CLOSED'
  | 'AWARDED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

/** Bid (cotización) status lifecycle */
export type BidStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

/** Escrow (payment custody) status */
export type EscrowStatus = 'HELD' | 'RELEASED' | 'REFUNDED';

/** Wallet transaction types */
export type TransactionType =
  | 'CREDIT_PURCHASE'
  | 'BID_PLACED'
  | 'ESCROW_HOLD'
  | 'ESCROW_RELEASE'
  | 'REFUND'
  | 'WITHDRAWAL'
  | 'BONUS';

/** Wallet operation direction */
export type WalletOperation = 'CREDIT' | 'DEBIT';

/** Service status (Eje 1 — directory) */
export type ServiceStatus = 'ACTIVE' | 'PAUSED' | 'DELETED';

/** Job vacancy status (Eje 2) */
export type JobVacancyStatus = 'OPEN' | 'CLOSED' | 'FILLED' | 'EXPIRED';

/** Job application status */
export type ApplicationStatus = 'SUBMITTED' | 'SHORTLISTED' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED';

/** Urgency levels for service requests */
export type UrgencyLevel = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

/** Freelancer availability */
export type Availability = 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';

/** Job types */
export type JobType = 'FULL_TIME' | 'PART_TIME' | 'HOURLY' | 'TEMPORARY' | 'COMMISSION';

/** Pricing types for services */
export type PricingType = 'FIXED' | 'HOURLY' | 'NEGOTIABLE';

/** Chat message types */
export type MessageType = 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM';

/** Notification types */
export type NotificationType =
  | 'TICKET_NEARBY'
  | 'BID_RECEIVED'
  | 'BID_ACCEPTED'
  | 'BID_REJECTED'
  | 'PAYMENT_RECEIVED'
  | 'KYC_STATUS'
  | 'TICKET_COMPLETED'
  | 'NEW_MESSAGE';

/** Document types accepted for KYC */
export type DocumentType = 'CC' | 'CE' | 'TP' | 'PP' | 'PASSPORT';

// ============================================================================
// Shared Types
// ============================================================================

/** Geolocation with geohash indexing for proximity queries */
export interface GeoLocation {
  /** Latitude (WGS84) */
  lat: number;
  /** Longitude (WGS84) */
  lng: number;
  /** Geohash string — precision 6 (~610m radius) */
  geohash: string;
  /** Human-readable location name */
  name: string;
  /** 8 neighboring geohashes for radius queries */
  neighborHashes?: string[];
}

/** Portfolio item for freelancer profiles */
export interface PortfolioItem {
  id: string;
  title: string;
  description?: string;
  /** Firebase Storage URL */
  imageUrl: string;
  category: string;
  likes: number;
  createdAt: string;
}

/** OCR extraction result from KYC document processing */
export interface OCRResult {
  rawText: string;
  fields: {
    documentType?: DocumentType;
    documentNumber?: string;
    fullName?: string;
    dateOfBirth?: string;
    dateOfExpiry?: string;
    placeOfBirth?: string;
    nationality?: string;
  };
  /** Confidence score 0.0 - 1.0 */
  confidence: number;
  processedAt: string;
  imageUri: string;
}

// ============================================================================
// Collection: /users/{userId}
// ============================================================================

/**
 * User document — root profile for all user types.
 *
 * Rules:
 *   - create: Backend only (auth trigger)
 *   - read: Any authenticated user
 *   - update: Self only. Forbidden fields: role, isVerified, kycStatus, geoHash
 */
export interface UserDocument {
  id: string;
  email?: string;
  /** Phone in E.164 format: +573001234567 */
  phone: string;
  phoneVerified: boolean;
  name: string;
  displayName: string;
  avatarUrl?: string;
  role: UserRole;
  isVerified: boolean;
  isActive: boolean;

  /** Geolocation with geohash */
  geoHash: string;
  location?: GeoLocation;

  /** KYC status — incrustado, not subcollection */
  kycStatus: KYCStatus;

  /** Aggregate statistics */
  stats?: {
    totalJobs: number;
    totalServices: number;
    rating: number;
    reviewCount: number;
  };

  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Subcollection: /users/{userId}/freelancer_profiles/{profileId}
// ============================================================================

/**
 * Freelancer professional profile (Eje 1 — ANBAY Servicios).
 *
 * Indexed by Geohashes for proximity searches within 5km radius.
 *
 * Rules:
 *   - read: Public (marketplace browsing)
 *   - create: Self only (role=freelancer)
 *   - update: Self only. Protected fields: rating, totalReviews, totalJobs, isVerified, responseRate
 */
export interface FreelancerProfileDocument {
  id: string;
  /** Reference to parent /users/{userId} */
  userId: string;

  // Professional identity
  headline?: string;
  bio?: string;
  skills: string[];
  category: string;
  hourlyRate?: number;

  // Portfolio (max 10 items)
  portfolioItems: PortfolioItem[];
  certifications: string[];

  // Availability & service area
  availability: Availability;
  serviceLocation: GeoLocation & {
    /** Service coverage radius in km (default: 5) */
    radiusKm: number;
  };

  // Metrics
  rating: number;
  totalReviews: number;
  totalJobs: number;
  /** Chat response rate 0.0 - 1.0 (for ranking algorithm) */
  responseRate: number;

  // Status
  isVerified: boolean;
  status: ServiceStatus;

  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Subcollection: /users/{userId}/corporate_profiles/{profileId}
// ============================================================================

/**
 * Corporate/company profile for job posters (Eje 2).
 */
export interface CorporateProfileDocument {
  id: string;
  /** Reference to parent /users/{userId} */
  userId: string;
  companyName: string;
  taxId?: string;
  industry?: string;
  companySize?: string;
  description?: string;
  logoUrl?: string;
  isVerified: boolean;
  location?: GeoLocation;
  createdAt: string;
}

// ============================================================================
// Subcollection: /users/{userId}/wallets/{walletId}
// ============================================================================

/**
 * User wallet — credit and escrow balance.
 *
 * ⚠️ CRITICAL: This collection is READ-ONLY from the frontend.
 * All writes MUST go through Firebase Cloud Functions with atomic transactions.
 *
 * Rules:
 *   - read: Self only
 *   - create: Backend only (auth trigger)
 *   - update: Backend only (escrow/transaction triggers)
 *   - delete: Backend only
 */
export interface WalletDocument {
  id: string;
  userId: string;
  /** Available credits (USD equivalent) */
  balance: number;
  /** Funds held in escrow custody */
  escrowHeld: number;
  totalEarned: number;
  totalSpent: number;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Subcollection: /users/{userId}/wallets/{walletId}/transactions/{txId}
// ============================================================================

/**
 * Wallet transaction record — immutable audit log.
 *
 * Rules:
 *   - read: Self only
 *   - write: Backend only (never updated or deleted)
 */
export interface WalletTransactionDocument {
  id: string;
  walletId: string;
  type: TransactionType;
  operation: WalletOperation;
  amount: number;
  description: string;
  referenceId?: string;
  escrowId?: string;
  /** Balance after this transaction (for reconciliation) */
  balanceAfter: number;
  createdAt: string;
}

// ============================================================================
// Subcollection: /users/{userId}/notifications/{notifId}
// ============================================================================

/**
 * Push notification record.
 *
 * Rules:
 *   - read: Self only
 *   - write: Backend only (push service)
 */
export interface NotificationDocument {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

// ============================================================================
// Collection: /service_requests/{requestId} (Eje 3 — Marketplace Inverso)
// ============================================================================

/**
 * Service request — client submits an urgent need, freelancers bid.
 *
 * BIDDING RULES (IMMUTABLE):
 *   - maxBids: 3-5 (client chooses at creation)
 *   - currentBidCount >= maxBids → status = 'BIDDING_CLOSED' (automatic)
 *   - Once BIDDING_CLOSED, no more bids accepted
 *
 * Rules:
 *   - read: Authenticated users
 *   - create: Authenticated users (role=client)
 *   - update: Self only. Protected fields: currentBidCount, awardedBidId, status (auto)
 */
export interface ServiceRequestDocument {
  id: string;
  /** Client who created the request */
  clientId: string;
  /** Denormalized for queries */
  clientName: string;

  // Description
  title: string;
  description: string;
  /** AI-classified category */
  category?: string;
  subcategory?: string;
  urgency: UrgencyLevel;
  status: RequestStatus;

  // Multimedia (video max 10s)
  mediaUrls: string[];
  /** AI transcription from video */
  aiTranscription?: string;

  // Location
  location: GeoLocation & {
    /** Exact address */
    address?: string;
  };

  // Budget (USD equivalent)
  budgetMin?: number;
  budgetMax?: number;

  // Bidding (Eje 3 CORE — IMMUTABLE RULES)
  /** Max bids allowed: 3-5 */
  maxBids: number;
  /** Current number of bids received */
  currentBidCount: number;
  /** ID of the winning bid */
  awardedBidId?: string;
  /** When bidding was auto-closed */
  biddingClosedAt?: string;

  // AI Matching
  matchedFreelancerIds?: string[];
  /** AI classification confidence 0.0 - 1.0 */
  aiCategoryConfidence?: number;

  // Expiration
  /** Auto-close if no bids in 24h */
  expiresAt?: string;

  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Subcollection: /service_requests/{requestId}/bids/{bidId}
// ============================================================================

/**
 * Bid (cotización) — freelancer's proposal for a service request.
 *
 * Rules:
 *   - read: Authenticated users
 *   - create: Authenticated users (role=freelancer), must match freelancerId
 *   - update: Backend only (ACCEPT/REJECT status changes)
 *   - delete: Never
 */
export interface BidDocument {
  id: string;
  /** Parent service request */
  requestId: string;
  freelancerId: string;
  freelancerName: string;
  freelancerProfileId: string;

  amount: number;
  description: string;
  estimatedHours?: number;
  estimatedDays?: number;

  status: BidStatus;
  /** Haversine distance in km (calculated) */
  distance?: number;

  createdAt: string;
}

// ============================================================================
// Subcollection: /service_requests/{requestId}/chat/{roomId}/messages/{msgId}
// ============================================================================

/**
 * Chat room for a service request (created when first bid is accepted).
 */
export interface ChatRoomDocument {
  id: string;
  requestId: string;
  /** Array of participant user IDs */
  participants: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Chat message within a room.
 */
export interface ChatMessageDocument {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  content: string;
  messageType: MessageType;
  isRead: boolean;
  createdAt: string;
}

// ============================================================================
// Collection: /job_vacancies/{jobId} (Eje 2 — ANBAY Jobs)
// ============================================================================

/**
 * Job vacancy posted by companies (Eje 2 — Busco Empleo).
 * One-click apply + integrated real-time chat.
 *
 * Rules:
 *   - read: Public
 *   - create: Authenticated users (role=company)
 *   - update: Self only
 */
export interface JobVacancyDocument {
  id: string;
  /** Company user ID */
  companyId: string;
  companyName: string;
  companyLogoUrl?: string;

  // Job details
  title: string;
  description: string;
  category: string;
  jobType: JobType;

  // Location
  location: GeoLocation;

  // Compensation
  salary?: string;
  salaryMin?: number;
  salaryMax?: number;

  // Engagement
  isUrgent: boolean;
  applicantCount: number;
  maxApplicants: number;

  status: JobVacancyStatus;

  // Dates
  postedAt: string;
  expiresAt: string;
  createdAt: string;
}

// ============================================================================
// Subcollection: /job_vacancies/{jobId}/applications/{appId}
// ============================================================================

/**
 * Job application (one-click apply).
 *
 * Rules:
 *   - read: Authenticated users
 *   - create: Authenticated users (role=freelancer or client)
 *   - update: Backend only (status changes)
 *   - delete: Never
 */
export interface JobApplicationDocument {
  id: string;
  jobId: string;
  userId: string;
  userName: string;
  userAvatarUrl?: string;
  freelancerProfileId?: string;
  coverNote?: string;
  status: ApplicationStatus;
  createdAt: string;
}

// ============================================================================
// Collection: /escrows/{escrowId}
// ============================================================================

/**
 * Escrow — payment held in custody until service completion.
 *
 * ⚠️ IMMUTABLE: Only backend can create and modify.
 * Status transitions: HELD → RELEASED | REFUNDED
 *
 * Rules:
 *   - read: Participants only (clientId, freelancerId)
 *   - create: Backend only (createEscrow Cloud Function)
 *   - update: Backend only (releaseEscrow Cloud Function)
 *   - delete: Never
 */
export interface EscrowDocument {
  id: string;
  requestId: string;
  clientId: string;
  freelancerId: string;
  bidId: string;
  amount: number;
  status: EscrowStatus;

  // QR Code for presential release
  /** Format: ANBAY-{escrowId}-{timestampBase36}{randomBase36} */
  qrCode: string;
  qrExpiresAt?: string;
  releasedAt?: string;

  createdAt: string;
}

// ============================================================================
// Collection: /services/{serviceId} (Eje 1 — Directorio)
// ============================================================================

/**
 * Service listing for the freelancer directory (Eje 1 — ANBAY Freelance).
 * Like a "Milanuncios" for professional services.
 */
export interface ServiceDocument {
  id: string;
  freelancerId: string;
  freelancerName: string;
  freelancerAvatarUrl?: string;

  title: string;
  description: string;
  category: string;
  subcategory?: string;

  // Multimedia
  images: string[];
  videoUrl?: string;

  // Location
  location: GeoLocation;

  // Pricing
  pricingType: PricingType;
  price?: number;

  // Engagement
  likes: number;
  views: number;

  status: ServiceStatus;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Firestore Collection & Subcollection Constants
// ============================================================================

/** Root-level Firestore collections */
export const COLLECTIONS = {
  USERS: 'users',
  SERVICE_REQUESTS: 'service_requests',
  JOB_VACANCIES: 'job_vacancies',
  ESCROWS: 'escrows',
  SERVICES: 'services',
} as const;

/** Subcollections (nested under parent documents) */
export const SUBCOLLECTIONS = {
  FREELANCER_PROFILES: 'freelancer_profiles',
  CORPORATE_PROFILES: 'corporate_profiles',
  WALLETS: 'wallets',
  TRANSACTIONS: 'transactions',
  NOTIFICATIONS: 'notifications',
  BIDS: 'bids',
  CHAT: 'chat',
  MESSAGES: 'messages',
  APPLICATIONS: 'applications',
} as const;

// ============================================================================
// Business Rule Constants (IMMUTABLE)
// ============================================================================

/** Bidding limits for Eje 3 — service_requests */
export const BIDDING_RULES = {
  /** Minimum number of bids a client can accept */
  MIN_BID_LIMIT: 3,
  /** Maximum number of bids a client can accept */
  MAX_BID_LIMIT: 5,
  /** Default max bids if client doesn't specify */
  DEFAULT_MAX_BIDS: 5,
  /** Hours before auto-closing a request with no bids */
  EXPIRY_HOURS: 24,
  /** Hours before ghosting refund kicks in */
  GHOSTING_HOURS: 24,
} as const;

/** Geospatial search constants */
export const GEO_RULES = {
  /** Default service radius for freelancer search (km) */
  DEFAULT_SEARCH_RADIUS_KM: 5,
  /** Maximum service radius a freelancer can set (km) */
  MAX_SERVICE_RADIUS_KM: 50,
  /** Geohash precision for indexing (~610m) */
  GEOHASH_PRECISION: 6,
} as const;

/** Ranking algorithm weights */
export const RANKING_WEIGHTS = {
  /** Distance factor multiplier (closer = better) */
  DISTANCE: 10,
  /** Penalty points for missing KYC verification */
  KYC_PENALTY: 50,
  /** Response rate factor multiplier (more responsive = better) */
  RESPONSE_RATE: 30,
  /** Rating factor multiplier (higher = better) */
  RATING: 5,
} as const;

/** reCAPTCHA Enterprise configuration */
export const RECAPTCHA_CONFIG = {
  /** Site key for Enterprise assessments */
  SITE_KEY: '6LfV6_0sAAAAAHPKVYnVNDkjy_66fvTBo_ytecWF',
  /** Minimum score to pass (0.0 = bot, 1.0 = human) */
  BOT_SCORE_THRESHOLD: 0.5,
  /** Protected actions */
  ACTIONS: [
    'LOGIN',
    'REGISTER',
    'KYC_UPLOAD',
    'CREATE_REQUEST',
    'WALLET_CREDITS',
    'BID_SUBMIT',
  ] as const,
} as const;

/** Type for reCAPTCHA actions */
export type RecaptchaAction = (typeof RECAPTCHA_CONFIG.ACTIONS)[number];
