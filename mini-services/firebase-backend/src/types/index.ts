// ============================================================================
// ANBAY Servicios — Firestore Document Types
// ============================================================================
// Todas las colecciones y subcolecciones del esquema NoSQL.
// Idioma: Español (dominio COL/VEN)
// ============================================================================

// ─── Roles & Status ──────────────────────────────────────────────────────────

export type UserRole = 'CLIENT' | 'FREELANCE' | 'CORPORATE';

export type KYCStatus = 'NOT_STARTED' | 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED';

export type DocumentType = 'CC' | 'CE' | 'TP' | 'PP' | 'PASSPORT';

export type ServiceStatus = 'ACTIVE' | 'PAUSED' | 'DELETED';

export type JobStatus = 'OPEN' | 'CLOSED' | 'EXPIRED';

export type RequestStatus =
  | 'DRAFT'
  | 'OPEN'
  | 'MATCHING'
  | 'BIDDING'
  | 'AWARDED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type BidStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export type EscrowStatus = 'HELD' | 'RELEASED' | 'REFUNDED';

export type TransactionType =
  | 'CREDIT_PURCHASE'
  | 'BID_PLACED'
  | 'ESCROW_HOLD'
  | 'ESCROW_RELEASE'
  | 'REFUND'
  | 'WITHDRAWAL'
  | 'BONUS';

export type WalletOperation = 'CREDIT' | 'DEBIT';

// ─── Geohash Index Entry ─────────────────────────────────────────────────────

export interface GeohashEntry {
  /** Geohash string de precisión 6 (~610m) */
  hash: string;
  /** Latitud del centro del hash */
  lat: number;
  /** Longitud del centro del hash */
  lng: number;
  /** ID del documento padre (user/service/request) */
  ref: string;
}

// ─── Users ───────────────────────────────────────────────────────────────────
// Colección: /users/{userId}

export interface UserDocument {
  id: string;
  email?: string;
  phone: string;
  phoneVerified: boolean;
  name: string;
  displayName: string;
  avatarUrl?: string;
  role: UserRole;
  isVerified: boolean;
  isActive: boolean;

  // Ubicación con geohash
  location?: {
    lat: number;
    lng: number;
    name: string;
    geohash: string;
    /** Geohashes vecinos para queries de radio */
    neighborHashes: string[];
  };

  // KYC
  kyc?: {
    status: KYCStatus;
    documentType?: DocumentType;
    documentNumber?: string;
    ocrResult?: OCRResult;
    biometricMatch?: number;
    submittedAt?: string;
    reviewedAt?: string;
    rejectionReason?: string;
  };

  // Estadísticas
  stats?: {
    totalJobs: number;
    totalServices: number;
    rating: number;
    reviewCount: number;
  };

  createdAt: string;
  updatedAt: string;
}

// ─── Freelancer Profiles ─────────────────────────────────────────────────────
// Subcolección: /users/{userId}/freelancerProfile/{profileId}

export interface FreelancerProfileDocument {
  id: string;
  userId: string;

  headline?: string;
  bio?: string;
  skills: string[];
  hourlyRate?: number;
  availability: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';

  // Portafolio multimedia
  portfolioItems: PortfolioItem[];

  // Certificaciones
  certifications: string[];

  // Ubicación de servicio
  serviceLocation: {
    lat: number;
    lng: number;
    geohash: string;
    neighborHashes: string[];
    radiusKm: number;
    cityName: string;
  };

  isVerified: boolean;
  status: ServiceStatus;
  totalJobs: number;
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  description?: string;
  imageUrl: string;
  category: string;
  likes: number;
  createdAt: string;
}

// ─── Corporate Profiles ─────────────────────────────────────────────────────
// Subcolección: /users/{userId}/corporateProfile/{profileId}

export interface CorporateProfileDocument {
  id: string;
  userId: string;
  companyName: string;
  taxId?: string;
  industry?: string;
  companySize?: string;
  description?: string;
  logoUrl?: string;
  isVerified: boolean;
  location?: {
    lat: number;
    lng: number;
    geohash: string;
    name: string;
  };
  createdAt: string;
}

// ─── Services (Directorio — Eje 1: ANBAY Freelance) ─────────────────────────
// Colección: /services/{serviceId}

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

  // Ubicación
  location: {
    lat: number;
    lng: number;
    geohash: string;
    neighborHashes: string[];
    name: string;
  };

  // Pricing
  pricingType: 'FIXED' | 'HOURLY' | 'NEGOTIABLE';
  price?: number;

  // Engagement
  likes: number;
  views: number;

  status: ServiceStatus;
  createdAt: string;
  updatedAt: string;
}

// ─── Jobs (Eje 2: ANBAY Jobs) ───────────────────────────────────────────────
// Colección: /jobs/{jobId}

export interface JobDocument {
  id: string;
  companyId?: string;
  companyName: string;
  companyLogoUrl?: string;

  position: string;
  description: string;
  category: string;
  jobType: 'FULL_TIME' | 'PART_TIME' | 'HOURLY' | 'TEMPORARY' | 'COMMISSION';

  // Ubicación
  location: {
    lat: number;
    lng: number;
    geohash: string;
    neighborHashes: string[];
    name: string;
  };

  // Compensación
  salary?: string;
  salaryMin?: number;
  salaryMax?: number;

  // Engagement
  isUrgent: boolean;
  applicantCount: number;
  status: JobStatus;

  // Fechas
  postedAt: string;
  expiresAt: string;
  createdAt: string;
}

// ─── Applications (Subcolección de Jobs) ────────────────────────────────────
// Subcolección: /jobs/{jobId}/applications/{applicationId}

export interface JobApplicationDocument {
  id: string;
  userId: string;
  userName: string;
  userAvatarUrl?: string;
  freelancerProfileId?: string;
  status: 'PENDING' | 'SHORTLISTED' | 'INTERVIEW' | 'ACCEPTED' | 'REJECTED';
  coverNote?: string;
  createdAt: string;
}

// ─── Requests (Eje 3: ANBAY Licitación — Marketplace Inverso) ───────────────
// Colección: /requests/{requestId}

export interface RequestDocument {
  id: string;
  clientId: string;
  clientName: string;

  title: string;
  description: string;

  // IA: clasificación automática
  category?: string;
  subcategory?: string;
  urgency: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  status: RequestStatus;

  // Multimedia (video de 10s de la urgencia)
  mediaUrls: string[];
  aiTranscription?: string;

  // Ubicación
  location: {
    lat: number;
    lng: number;
    geohash: string;
    neighborHashes: string[];
    name: string;
    address?: string;
  };

  // Presupuesto
  budgetMin?: number;
  budgetMax?: number;

  // Licitación
  maxBids: number;
  currentBidCount: number;
  awardedBidId?: string;

  // Matching IA
  matchedFreelancerIds?: string[];
  aiCategoryConfidence?: number;

  // Tiempos
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Bids (Subcolección de Requests) ────────────────────────────────────────
// Subcolección: /requests/{requestId}/bids/{bidId}

export interface BidDocument {
  id: string;
  requestId: string;
  freelancerId: string;
  freelancerName: string;
  freelancerAvatarUrl?: string;
  freelancerProfileId: string;

  amount: number;
  description: string;
  estimatedHours?: number;
  estimatedDays?: number;

  status: BidStatus;
  distance?: number;

  createdAt: string;
}

// ─── Wallet (Subcolección de Users) ─────────────────────────────────────────
// Subcolección: /users/{userId}/wallet/{walletId}

export interface WalletDocument {
  id: string;
  userId: string;
  balance: number;
  escrowHeld: number;
  totalEarned: number;
  totalSpent: number;
  createdAt: string;
  updatedAt: string;
}

// ─── Wallet Transactions (Subcolección de Wallet) ───────────────────────────
// Subcolección: /users/{userId}/wallet/{walletId}/transactions/{txId}

export interface WalletTransactionDocument {
  id: string;
  walletId: string;
  type: TransactionType;
  operation: WalletOperation;
  amount: number;
  description: string;
  referenceId?: string;
  escrowId?: string;
  balanceAfter: number;
  createdAt: string;
}

// ─── Escrow (Colección raíz) ────────────────────────────────────────────────
// Colección: /escrows/{escrowId}

export interface EscrowDocument {
  id: string;
  requestId: string;
  clientId: string;
  freelancerId: string;
  bidId: string;
  amount: number;
  status: EscrowStatus;

  // QR code para release
  qrCode: string;
  qrExpiresAt?: string;
  releasedAt?: string;

  createdAt: string;
}

// ─── Chat (Subcolección de Requests) ────────────────────────────────────────
// Subcolección: /requests/{requestId}/chat/{roomId}

export interface ChatRoomDocument {
  id: string;
  requestId: string;
  participants: string[];
  createdAt: string;
  updatedAt: string;
}

// ─── Messages (Subcolección de Chat) ────────────────────────────────────────
// Subcolección: /requests/{requestId}/chat/{roomId}/messages/{msgId}

export interface ChatMessageDocument {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  content: string;
  messageType: 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM';
  isRead: boolean;
  createdAt: string;
}

// ─── Notifications (Subcolección de Users) ──────────────────────────────────
// Subcolección: /users/{userId}/notifications/{notifId}

export interface NotificationDocument {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

// ─── OCR Result (Estructura interna) ───────────────────────────────────────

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
  confidence: number;
  processedAt: string;
  imageUri: string;
}

// ─── Firestore Constants ─────────────────────────────────────────────────────

export const COLLECTIONS = {
  USERS: 'users',
  SERVICES: 'services',
  JOBS: 'jobs',
  REQUESTS: 'requests',
  ESCROWS: 'escrows',
} as const;

export const SUBCOLLECTIONS = {
  FREELANCER_PROFILE: 'freelancerProfile',
  CORPORATE_PROFILE: 'corporateProfile',
  WALLET: 'wallet',
  TRANSACTIONS: 'transactions',
  APPLICATIONS: 'applications',
  BIDS: 'bids',
  CHAT: 'chat',
  MESSAGES: 'messages',
  NOTIFICATIONS: 'notifications',
} as const;
