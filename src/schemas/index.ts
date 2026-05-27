import { z } from "zod";

// ============================================================================
// ANBAY Servicios — Zod Validation Schemas
// ============================================================================

// ---- Auth ----

export const registerSchema = z.object({
  email: z.string().email("Correo electrónico inválido."),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .regex(/[A-Z]/, "Debe incluir al menos una letra mayúscula.")
    .regex(/[0-9]/, "Debe incluir al menos un número."),
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres."),
  phone: z.string().optional(),
  role: z.enum(["CLIENT", "FREELANCE", "CORPORATE"]).default("CLIENT"),
  recaptchaToken: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email("Correo electrónico inválido."),
  password: z.string().min(1, "La contraseña es obligatoria."),
  recaptchaToken: z.string().optional(),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Token de refresco obligatorio."),
});

// ---- KYC ----
// NOTE: userId comes from JWT auth, not request body

export const kycSubmitSchema = z.object({
  step: z.enum(["DOCUMENT", "LIVENESS", "BIOMETRIC"]),
  documentType: z.enum(["CC", "CE", "PASSPORT"]).optional(),
  documentNumber: z.string().optional(),
  documentFrontUrl: z.string().url().optional(),
  documentBackUrl: z.string().url().optional(),
  livenessPhotoUrl: z.string().url().optional(),
  livenessVideoUrl: z.string().url().optional(),
  biometricMatch: z.number().min(0).max(100).optional(),
});

// ---- Tickets ----
// NOTE: clientId comes from JWT auth, not request body

export const createTicketSchema = z.object({
  title: z.string().min(5, "El título debe tener al menos 5 caracteres."),
  description: z.string().min(20, "Describe tu necesidad con al menos 20 caracteres."),
  category: z.string().min(1, "Selecciona una categoría."),
  urgency: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  locationName: z.string().optional(),
  budgetMin: z.number().min(0).optional(),
  budgetMax: z.number().min(0).optional(),
  maxBids: z.number().int().min(1).max(10).default(5),
  mediaUrls: z.array(z.string()).optional(),
  recaptchaToken: z.string().optional(),
});

// ---- Bids ----
// NOTE: freelancerId comes from JWT auth, not request body

export const createBidSchema = z.object({
  amount: z.number().positive("El monto debe ser mayor a 0."),
  description: z.string().min(5, "Describe tu propuesta."),
  estimatedHours: z.number().positive().optional(),
  estimatedDays: z.number().int().positive().optional(),
  recaptchaToken: z.string().optional(),
});

// ---- Reviews ----
// NOTE: clientId comes from JWT auth, not request body

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

// ---- Chat ----
// NOTE: senderId comes from JWT auth, not request body

export const sendMessageSchema = z.object({
  content: z.string().min(1, "El mensaje no puede estar vacío."),
  messageType: z.enum(["TEXT", "IMAGE", "FILE", "SYSTEM"]).default("TEXT"),
});

// ---- Wallet ----
// NOTE: userId comes from JWT auth, not request body

export const addCreditsSchema = z.object({
  amount: z.number().positive("El monto debe ser mayor a 0."),
  description: z.string().optional(),
  recaptchaToken: z.string().optional(),
});

// ---- Payments ----
// NOTE: userId/clientId/freelancerId come from JWT auth, not request body

export const buyCreditsSchema = z.object({
  credits: z.number().int().positive(),
  amount: z.number().positive(),
  recaptchaToken: z.string().optional(),
});

export const holdEscrowSchema = z.object({
  ticketId: z.string().min(1),
  bidId: z.string().min(1),
  recaptchaToken: z.string().optional(),
});

export const releaseEscrowSchema = z.object({
  ticketId: z.string().min(1),
});

// ---- Freelancers ----

export const updateAvailabilitySchema = z.object({
  availability: z.enum(["AVAILABLE", "BUSY", "UNAVAILABLE"]),
});

export const updateFreelancerProfileSchema = z.object({
  headline: z.string().max(100).optional(),
  bio: z.string().max(1000).optional(),
  skills: z.array(z.string()).optional(),
  hourlyRate: z.number().min(0).optional(),
  serviceRadius: z.number().int().min(1).max(50).optional(),
});

// ---- Notifications ----

export const createNotificationSchema = z.object({
  userId: z.string().min(1),
  type: z.enum([
    "TICKET_NEARBY",
    "BID_RECEIVED",
    "BID_ACCEPTED",
    "BID_REJECTED",
    "PAYMENT_RECEIVED",
    "KYC_STATUS",
    "TICKET_COMPLETED",
    "NEW_MESSAGE",
  ]),
  title: z.string().min(1),
  message: z.string().min(1),
  data: z.string().optional(),
});

// ---- Push ----

export const sendPushSchema = z.object({
  userIds: z.array(z.string()).min(1, "Se requiere al menos un usuario."),
  title: z.string().min(1),
  body: z.string().min(1),
  data: z.record(z.string(), z.any()).optional(),
});

// NOTE: userId comes from JWT auth, not request body
export const subscribePushSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string(),
    auth: z.string(),
  }),
});

// ---- Upload ----
// NOTE: userId comes from JWT auth, not request body

export const uploadFileSchema = z.object({
  fileName: z.string().min(1),
  mimeType: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
    "application/pdf",
  ]),
  fileData: z.string().min(1, "Datos del archivo obligatorios."),
  purpose: z.enum(["document-front", "document-back", "liveness", "service-attachment"]).optional(),
  recaptchaToken: z.string().optional(),
});

// ---- AI ----

export const classifySchema = z.object({
  text: z.string().min(10, "Texto a clasificar obligatorio (mín. 10 chars)."),
});

// NOTE: userId comes from JWT auth, not request body
export const ocrSchema = z.object({
  imageBase64: z.string().min(100, "Imagen en base64 obligatoria.").optional(),
  imageUri: z.string().optional(),
});

// ---- Jobs (Eje 2) ----

export const updateJobSchema = z.object({
  title: z.string().min(5).max(150).optional(),
  description: z.string().min(20).max(5000).optional(),
  salary: z.number().min(0).optional(),
  salaryType: z.enum(["MONTHLY", "BIWEEKLY", "WEEKLY", "HOURLY", "PROJECT"]).optional(),
  location: z.string().max(200).optional(),
  locationName: z.string().max(200).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  category: z.string().max(100).optional(),
  requiredSkills: z.array(z.string().max(50)).max(15).optional(),
  maxApplicants: z.number().int().min(1).max(200).optional(),
  status: z.enum(["OPEN", "CLOSED"]).optional(),
});

export const updateApplicationSchema = z.object({
  status: z.enum(["INTERVIEWED", "REJECTED", "HIRED"]),
});

// ---- Corporate ----

export const createCorporateProfileSchema = z.object({
  companyName: z.string().min(2, "El nombre de la empresa es obligatorio.").max(200),
  taxId: z.string().max(50).optional(),
  industry: z.string().max(100).optional(),
  companySize: z.enum(["1-10", "11-50", "51-200", "200+"]).optional(),
  website: z.string().url().optional().or(z.literal("")),
  description: z.string().max(2000).optional(),
  logoUrl: z.string().url().optional(),
});

export const updateCorporateProfileSchema = createCorporateProfileSchema.partial();

// ---- Helper ----

export function validateBody<T>(schema: z.ZodSchema<T>, body: unknown) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const firstError = (result.error as any).errors?.[0];
    return {
      ok: false as const,
      error: firstError?.message || "Datos inválidos.",
    };
  }
  return { ok: true as const, data: result.data };
}
