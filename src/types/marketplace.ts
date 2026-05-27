/**
 * TypeScript type definitions for ANBAY Servicios
 */

// ============================================================================
// User Roles
// ============================================================================

export type UserRole = "CLIENT" | "FREELANCE" | "CORPORATE";

// ============================================================================
// KYC
// ============================================================================

export type KYCStatus = "PENDING" | "IN_REVIEW" | "APPROVED" | "REJECTED";

export interface KYCVerification {
  id: string;
  userId: string;
  status: KYCStatus;
  documentType?: string;
  documentNumber?: string;
  documentFrontUrl?: string;
  documentBackUrl?: string;
  livenessVideoUrl?: string;
  livenessPhotoUrl?: string;
  biometricMatch?: number;
  submittedAt?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

// ============================================================================
// Users
// ============================================================================

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  isVerified: boolean;
  isActive: boolean;
  latitude?: number;
  longitude?: number;
  locationName?: string;
  createdAt: string;
  kyc?: KYCVerification;
  freelancerProfile?: FreelancerProfile;
  corporateProfile?: CorporateProfile;
}

// ============================================================================
// Freelancer
// ============================================================================

export type FreelancerAvailability =
  | "AVAILABLE"
  | "BUSY"
  | "UNAVAILABLE";

export interface FreelancerProfile {
  id: string;
  userId: string;
  headline?: string;
  bio?: string;
  skills: string[];
  hourlyRate?: number;
  rating: number;
  totalReviews: number;
  totalJobs: number;
  availability: FreelancerAvailability;
  portfolioUrls?: string[];
  certifications?: string[];
  isVerified: boolean;
  latitude?: number;
  longitude?: number;
  serviceRadius: number;
  user?: User;
}

// ============================================================================
// Corporate
// ============================================================================

export interface CorporateProfile {
  id: string;
  userId: string;
  companyName: string;
  taxId?: string;
  industry?: string;
  companySize?: string;
  description?: string;
  logoUrl?: string;
  isVerified: boolean;
}

// ============================================================================
// Service Requests (Marketplace Inverso)
// ============================================================================

export type ServiceRequestStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "BIDDING_CLOSED"
  | "AWARDED"
  | "COMPLETED"
  | "CANCELLED";

export type ServiceRequestUrgency = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export interface ServiceRequest {
  id: string;
  clientId: string;
  title: string;
  description: string;
  category: string;
  urgency: ServiceRequestUrgency;
  status: ServiceRequestStatus;
  latitude: number;
  longitude: number;
  locationName?: string;
  budgetMin?: number;
  budgetMax?: number;
  maxBids: number;
  currentBidCount: number;
  mediaUrls?: string[];
  awardedBidId?: string;
  awardedBid?: Bid;
  expiresAt?: string;
  createdAt: string;
  client?: User;
  bids?: Bid[];
}

// ============================================================================
// Bids (Cotizaciones)
// ============================================================================

export type BidStatus = "PENDING" | "ACCEPTED" | "REJECTED";

export interface Bid {
  id: string;
  requestId: string;
  ticketId?: string;
  freelancerId: string;
  freelancerProfileId: string;
  amount: number;
  description: string;
  estimatedHours?: number;
  estimatedDays?: number;
  status: BidStatus;
  submittedAt: string;
  freelancer?: User;
  freelancerProfile?: FreelancerProfile;
  distance?: number;
}

// ============================================================================
// Wallet & Credits
// ============================================================================

export interface Wallet {
  id: string;
  userId: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  transactions: CreditTransaction[];
}

export type CreditTransactionType =
  | "CREDIT_PURCHASE"
  | "BID_PLACED"
  | "SERVICE_PAYMENT"
  | "REFUND"
  | "BONUS";

export interface CreditTransaction {
  id: string;
  walletId: string;
  type: CreditTransactionType;
  amount: number;
  description: string;
  referenceId?: string;
  createdAt: string;
}

// ============================================================================
// Chat
// ============================================================================

export interface ChatRoom {
  id: string;
  requestId: string;
  ticketId?: string;
  members: { userId: string; user?: User }[];
  messages: ChatMessage[];
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  messageType: "TEXT" | "IMAGE" | "FILE" | "SYSTEM";
  isRead: boolean;
  createdAt: string;
  sender?: User;
}

// ============================================================================
// Notifications
// ============================================================================

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface CreateServiceRequestPayload {
  title: string;
  description: string;
  category: string;
  urgency?: ServiceRequestUrgency;
  latitude: number;
  longitude: number;
  locationName?: string;
  budgetMin?: number;
  budgetMax?: number;
  maxBids?: number;
}

export interface SubmitBidRequest {
  amount: number;
  description: string;
  estimatedHours?: number;
  estimatedDays?: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Backward-compatible aliases (legacy naming)
export type TicketStatus = ServiceRequestStatus;
export type TicketUrgency = ServiceRequestUrgency;
export type ServiceTicket = ServiceRequest;
export type CreateTicketRequest = CreateServiceRequestPayload;

// ============================================================================
// WebSocket Events
// ============================================================================

export interface NearbyTicketEvent {
  ticketId: string;
  title: string;
  category: string;
  description?: string;
  latitude: number;
  longitude: number;
  locationName?: string;
  budgetMin?: number;
  budgetMax?: number;
  urgency?: string;
  maxBids?: number;
  distance: number;
  timestamp: string;
}

export interface NewBidEvent {
  ticketId: string;
  freelancerId: string;
  freelancerName: string;
  amount: number;
  description: string;
  timestamp: string;
}
