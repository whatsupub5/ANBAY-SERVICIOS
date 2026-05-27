# ANBAY Servicios — Arquitectura Definitiva de Software

> **Versión:** 1.0.0 — INMUTABLE  
> **Proyecto:** anbay.app  
> **Última actualización:** Junio 2025  
> **Autoridad:** Principal Software Architect & Lead Core Maintainer  
>
> ⚠️ **GOBERNANZA:** Este documento establece las reglas arquitectónicas, de datos y de código que son **obligatorias e inquebrantables**. Cualquier desarrollador, editor o sistema de CI/CD debe respetar estos límites sin romper las dependencias aquí definidas. Los cambios requieren aprobación del Lead Core Maintainer.

---

## Tabla de Contenidos

1. [Reglas Globales de Ingeniería (Anti-Rotura)](#1-reglas-globales-de-ingeniería-anti-rotura)
2. [Sistema de Diseño Innegociable](#2-sistema-de-diseño-inegable-fresh-minimalist)
3. [Arquitectura por Capas](#3-arquitectura-por-capas)
4. [Infraestructura Cloud y Autenticación](#4-infraestructura-cloud-y-autenticación)
5. [Esquema de Datos Firestore (NoSQL)](#5-esquema-de-datos-firestore-nosql)
6. [Reglas de Negocio y Lógica Core](#6-reglas-de-negocio-y-lógica-core)
7. [Mapa de Endpoints API](#7-mapa-de-endpoints-api)
8. [Estructura de Directorios](#8-estructura-de-directorios)
9. [Seguridad y Cumplimiento](#9-seguridad-y-cumplimiento)
10. [Glosario de Tipos y Enumeraciones](#10-glosario-de-tipos-y-enumeraciones)

---

## 1. Reglas Globales de Ingeniería (Anti-Rotura)

### 1.1 Arquitectura Limpia — Separación Estricta de Capas

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND LAYER                            │
│  React Native / Expo (Mobile)  |  Next.js (Web PWA)        │
│  Regla: NINGÚN acceso directo a DB o pasarelas de pago     │
└────────────────────────┬────────────────────────────────────┘
                         │ Hooks / Services aislados
┌────────────────────────▼────────────────────────────────────┐
│                    API LAYER (BFF)                          │
│  Next.js 16 — App Router — API Routes                      │
│  Regla: Solo orquestación, validación (Zod) y JWT          │
└────────────────────────┬────────────────────────────────────┘
                         │ SDK / gRPC
┌────────────────────────▼────────────────────────────────────┐
│                 BACKEND / SERVICES LAYER                    │
│  Firebase Cloud Functions (Node.js 20)                     │
│  Regla: Lógica de negocio, transacciones, webhooks         │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│                   DATA LAYER                                │
│  Firestore (NoSQL)  |  Firebase Auth  |  Stripe  |  Vertex │
└─────────────────────────────────────────────────────────────┘
```

**Principio de No-Inversión de Dependencias:**
- El Frontend NUNCA importa directamente de `src/lib/db.ts` ni de `firebase-admin`.
- Toda comunicación pasa por hooks (`src/hooks/`) o por API Routes (`src/app/api/`).
- Las Cloud Functions NUNCA importan componentes de React.

### 1.2 Principio de Responsabilidad Única (SRP)

| Entidad | Responsabilidad Única | PROHIBIDO |
|---------|----------------------|-----------|
| Componente visual | Renderizar UI + manejar estado local | Acceso a DB, lógica de pago |
| Hook personalizado | Consumir un servicio y exponer estado/mutaciones | Importar directamente Firebase Admin |
| API Route | Validar input (Zod), verificar JWT, orquestar servicio | Lógica de negocio compleja (>20 líneas) |
| Cloud Function | Lógica de negocio transaccional, webhooks, cron jobs | Renderizar HTML, manejar estado de UI |
| Zod Schema | Validar payloads de entrada | Lógica condicional, transformaciones complejas |
| TypeScript Interface | Definir la forma de los datos | Contener lógica de ejecución |

### 1.3 Tipado Estricto — CERO `any`

```
SEVERITY: ERROR
Regla: `no-explicit-any` habilitado en tsconfig.json + ESLint
Excepciones: NINGUNA. Usar `unknown` + type guard si es necesario.
```

- Todo payload de API debe implementar su interfaz o tipo correspondiente.
- Todo documento de Firestore debe implementar la interfaz definida en `src/types/firestore-schema.ts`.
- Los Zod schemas en `src/schemas/index.ts` deben coincidir 1:1 con los tipos de Firestore.

### 1.4 Convenciones de Nomenclatura

| Elemento | Convención | Ejemplo |
|----------|-----------|---------|
| Interfaces | PascalCase + sufijo descriptivo | `ServiceRequestDocument` |
| Tipos (union) | PascalCase | `UserRole`, `BidStatus` |
| Constantes | SCREAMING_SNAKE_CASE | `MAX_BID_LIMIT`, `BOT_SCORE_THRESHOLD` |
| Funciones | camelCase | `releaseEscrow()`, `verifyRecaptcha()` |
| Archivos de tipos | kebab-case o PascalCase | `firestore-schema.ts` |
| Colecciones Firestore | snake_case | `service_requests`, `job_vacancies` |
| Campos Firestore | camelCase | `createdAt`, `freelancerId` |
| API Routes | kebab-case | `/api/recaptcha/verify` |
| Variables de entorno | SCREAMING_SNAKE_CASE | `STRIPE_SECRET_KEY` |

---

## 2. Sistema de Diseño Inegable (Fresh Minimalist)

### 2.1 Paleta de Colores — INMUTABLE

| Token | Hex | Uso | WCAG |
|-------|-----|-----|------|
| `--background` | `#FFFFFF` | Fondo base de toda la app | — |
| `--card` | `#F8FAFC` | Tarjetas, superficies elevadas | — |
| `--foreground` | `#0F172A` | Texto principal | AA ✓ |
| `--muted-foreground` | `#64748B` | Texto secundario/deshabilitado | AA ✓ |
| `--primary` | `#3B82F6` | CTAs, acentos, botones principales | AA ✓ |
| `--primary-foreground` | `#FFFFFF` | Texto sobre botones primarios | AA ✓ |
| `--secondary` | `#F1F5F9` | Fondo de inputs, selects | — |
| `--destructive` | `#EF4444` | Errores, cancelaciones, peligros | AA ✓ |
| `--border` | `#E2E8F0` | Bordes, separadores | — |
| `--muted` | `#F1F5F9` | Fondo de badges, chips | — |

**Reglas INNEBABLES:**
- ❌ NO se permite modo oscuro. La app es light-only.
- ❌ NO se permite usar indigo, violeta, o cualquier otro tono de azul que no sea `#3B82F6`.
- ❌ NO se permite cambiar la fuente base.
- ✓ Todo componente nuevo DEBE usar exclusivamente estos tokens vía Tailwind CSS (`bg-primary`, `text-foreground`, etc.).

### 2.2 Tipografía — INMUTABLE

| Elemento | Fuente | Peso | Tamaño |
|----------|--------|------|--------|
| Base | Inter | 400 (Regular) | 16px (1rem) |
| Subtítulos | Inter | 600 (SemiBold) | 14-18px |
| Encabezados | Inter | 700 (Bold) | 20-28px |
| Monospace (código) | Geist Mono | 400 | 14px |

- Fuente cargada via `next/font/google` — variable CSS `--font-inter`.
- Se prohíbe cualquier otra fuente (Google Fonts, system fonts, etc.).

### 2.3 Espaciado y Layout

- Sistema de espaciado basado en múltiplos de `4px` (Tailwind default: 1 = 4px).
- Padding estándar para tarjetas: `p-4` (mobile) / `p-6` (desktop).
- Gap estándar entre elementos: `gap-4`.
- Border radius base: `0.75rem` (12px).
- Sombras: solo `shadow-sm` para tarjetas, `shadow-md` para modales. Nunca `shadow-lg`+.

### 2.4 Tokens de Implementación

Los tokens están definidos en `src/app/globals.css` (variables CSS `:root`) y en `src/lib/design-system.ts` (constantes TypeScript exportables para uso en componentes).

---

## 3. Arquitectura por Capas

### 3.1 Stack Tecnológico Definitivo

| Capa | Tecnología | Versión | Rol |
|------|-----------|---------|-----|
| Mobile App | React Native + Expo | SDK 52+ | Aplicación móvil nativa |
| Web PWA | Next.js 16 | 16.1+ | Aplicación web progresiva (BFF) |
| Lenguaje | TypeScript | 5.x | Tipado estricto en toda la app |
| UI Components | shadcn/ui (New York) | latest | Componentes accesibles |
| Backend | Firebase Cloud Functions | Node.js 20 | Lógica de negocio transaccional |
| Base de Datos | Firestore (NoSQL) | Native mode | Persistencia principal |
| Autenticación | Firebase Auth | Phone + SSO | Gestión de identidad |
| Pagos | Stripe | 2025-06+ | Escrow, créditos, checkout |
| IA | Vertex AI via ADC | Gemini 2.x | Clasificación, OCR, matching |
| Geolocalización | Geohash + Haversine | Custom | Búsquedas por radio (5km) |
| Validación | Zod | 4.x | Schemas de entrada/salida |
| Estado Cliente | Zustand | 5.x | Estado global React |
| Estado Servidor | TanStack Query | 5.x | Cache + sincronización |
| Anti-Bot | reCAPTCHA Enterprise | v3 | Protección en endpoints críticos |
| Notificaciones | Web Push (VAPID) | RFC 8292 | Push notifications del navegador |
| Mensajería | Socket.IO | 4.x | Chat en tiempo real |
| Storage | Firebase Storage | — | Imágenes, documentos KYC |

### 3.2 Flujo de Datos por Eje de Negocio

```
                    ┌──────────────────────────────────┐
                    │         USUARIO FINAL             │
                    │  (Mobile App / Web PWA)           │
                    └──────┬──────────┬──────────┬──────┘
                           │          │          │
              ┌────────────▼┐  ┌───────▼────┐  ┌─▼──────────────┐
              │   EJE 1     │  │   EJE 2    │  │    EJE 3       │
              │  SERVICIOS  │  │  EMPLEO    │  │  LICITACIÓN    │
              │  (Milanuncios)│ │ (JobToday) │  │ (Marketplace   │
              │             │  │            │  │  Inverso)       │
              └──────┬──────┘  └─────┬──────┘  └────┬───────────┘
                     │               │              │
    ┌────────────────▼───────────────▼──────────────▼───────────┐
    │                    API LAYER (BFF)                       │
    │  Next.js 16 — JWT Auth — Zod Validation — Rate Limiting  │
    └────────────────────────┬──────────────────────────────────┘
                             │
    ┌────────────────────────▼──────────────────────────────────┐
    │              BACKEND SERVICES (Cloud Functions)           │
    │  Escrow Manager │ Ghosting Cron │ Ranking Engine │ AI     │
    └────────────────────────┬──────────────────────────────────┘
                             │
    ┌────────────────────────▼──────────────────────────────────┐
    │                    DATA LAYER                             │
    │  Firestore │ Stripe │ Vertex AI │ Firebase Storage         │
    └───────────────────────────────────────────────────────────┘
```

### 3.3 Ejes de Negocio — Resumen

| Eje | Nombre | Propuesta de Valor | Target |
|-----|--------|--------------------|--------|
| **Eje 1** | ANBAY Servicios | Directorio de freelancers con portafolio y geohash | Freelancers independientes |
| **Eje 2** | ANBAY Jobs | Vacantes express con postulación 1-click + chat | Comercios y empresas |
| **Eje 3** | ANBAY Licitación | Marketplace inverso — el cliente pide, los profesionales cotizan | Clientes particulares |

---

## 4. Infraestructura Cloud y Autenticación

### 4.1 Firebase Authentication

```
Métodos soportados:
  ├── Teléfono (SMS OTP) — Primario para COL/VEN
  ├── Google SSO (OAuth2) — Secundario
  └── Email/Password — Reserva (solo web)
```

- **Flujo Phone Auth:** El usuario ingresa número → recibe OTP vía SMS → Firebase Auth verifica → se genera custom token → se crea/actualiza documento en Firestore `users`.
- **Regla:** No se permite autenticación anónima.
- **reCAPTCHA Enterprise** protege el login con el SITE_KEY: `6LfV6_0sAAAAAHPKVYnVNDkjy_66fvTBo_ytecWF`.

### 4.2 Autenticación ADC (Vertex AI)

```
Flujo de autenticación para IA:
  ┌─────────────────────────────────────────┐
  │  Google Cloud Application Default       │
  │  Credentials (ADC)                      │
  │                                         │
  │  Variable: GOOGLE_APPLICATION_CREDENTIALS│
  │  (en Cloud Functions: automático)       │
  │                                         │
  │  PROHIBIDO: Inyectar API keys estáticas│
  │  para Vertex AI en el código fuente.    │
  └─────────────────────────────────────────┘
```

- Las Cloud Functions usan ADC automáticamente (service account del proyecto).
- El SDK de Vertex AI se inicializa con credenciales por defecto de la aplicación.
- **JAMÁS** se hardcodea una API key de Vertex AI en variables de entorno o en código.

### 4.3 Variables de Entorno Obligatorias

Ver `.env.example` para la lista completa y actualizada.

```bash
# === GOOGLE CLOUD ===
GOOGLE_CLOUD_PROJECT="anbay-servicios-497514"
GOOGLE_CLOUD_LOCATION="global"
GOOGLE_GENAI_USE_VERTEXAI=True

# === STRIPE ===
STRIPE_SECRET_KEY="sk_test_..."           # Clave secreta de Stripe (test)
STRIPE_WEBHOOK_SECRET="whsec_..."         # Firma del webhook
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."  # Clave pública (cliente)

# === reCAPTCHA ENTERPRISE ===
RECAPTCHA_ENTERPRISE_PROJECT_ID="anbay-servicios"
RECAPTCHA_ENTERPRISE_SITE_KEY="6LfV6_0sAAAAAHPKVYnVNDkjy_66fvTBo_ytecWF"
GOOGLE_CLOUD_API_KEY="..."                # Para la Assessments API

# === FIREBASE ===
FIREBASE_PROJECT_ID="anbay-servicios"
FIREBASE_STORAGE_BUCKET="anbay-servicios.firebasestorage.app"

# === JWT (Next.js BFF) ===
JWT_SECRET="..."                          # openssl rand -hex 32

# === WEB PUSH (VAPID) ===
NEXT_PUBLIC_VAPID_PUBLIC_KEY="..."
VAPID_PRIVATE_KEY="..."
VAPID_SUBJECT="mailto:contacto@anbay.app"
```

### 4.4 Firebase Cloud Functions — Regiones

| Función | Región | Justificación |
|---------|--------|---------------|
| Todas las funciones | `southamerica-east1` (São Paulo) | Latencia mínima para COL/VEN |
| Firestore Triggers | Automática | Misma región que la DB |
| Cron Jobs (Ghosting) | `southamerica-east1` | Ejecución programada |

---

## 5. Esquema de Datos Firestore (NoSQL)

### 5.1 Diagrama de Colecciones

```
firestore/
├── users/                          ← Perfiles de usuario (genéricos)
│   ├── {userId}/
│   │   ├── (documento raíz)
│   │   ├── freelancer_profiles/    ← Subcolección (Eje 1)
│   │   ├── wallets/                ← Subcolección (economía)
│   │   │   └── {walletId}/
│   │   │       └── transactions/   ← Sub-subcolección
│   │   └── notifications/          ← Subcolección
│   │
├── service_requests/                ← Solicitudes de servicio (Eje 3)
│   ├── {requestId}/
│   │   ├── (documento raíz)
│   │   ├── bids/                   ← Subcolección de cotizaciones
│   │   └── chat/                   ← Subcolección de chat
│   │       └── {roomId}/
│   │           └── messages/       ← Sub-subcolección
│   │
├── job_vacancies/                  ← Vacantes de empleo (Eje 2)
│   ├── {jobId}/
│   │   ├── (documento raíz)
│   │   └── applications/           ← Subcolección de postulaciones
│   │
├── escrows/                        ← Pagos en custodia
│   └── {escrowId}/
│
└── services/                       ← Directorio de servicios (Eje 1)
    └── {serviceId}/
```

### 5.2 Colección `users`

**Propósito:** Perfiles genéricos de todos los usuarios del sistema. Es el documento raíz que contiene campos de control y enlaces a subcolecciones especializadas.

```typescript
interface UserDocument {
  id: string;                          // Firestore document ID
  email?: string;                      // Opcional (Phone Auth no requiere email)
  phone: string;                       // Formato E.164: +573001234567
  phoneVerified: boolean;              // Firebase Auth verification
  name: string;                        // Nombre completo
  displayName: string;                 // Nombre público (puede ser alias)
  avatarUrl?: string;                  // URL de Firebase Storage
  role: UserRole;                      // 'client' | 'freelancer' | 'company'
  isVerified: boolean;                 // Email/phone verificado
  isActive: boolean;                   // Cuenta activa (soft delete)
  
  // Geolocalización con Geohash
  geoHash: string;                     // Precisión 6 (~610m)
  location?: {
    lat: number;
    lng: number;
    name: string;                      // "Cúcuta, Colombia"
    neighborHashes: string[];          // 8 vecinos para queries de radio
  };
  
  // KYC (incrustado, no subcolección)
  kycStatus: KYCStatus;               // 'pending' | 'approved' | 'rejected'
  
  // Timestamps
  createdAt: string;                   // ISO 8601
  updatedAt: string;                   // ISO 8601
}
```

**Reglas de Firestore:**
- `create`: Solo backend (auth trigger al registrar en Firebase Auth).
- `read`: Cualquiera autenticado (para marketplace).
- `update`: Solo el propio usuario. Campos prohibidos de modificación: `role`, `isVerified`, `kycStatus`, `geoHash`.

### 5.3 Subcolección `freelancer_profiles` (Eje 1)

**Propósito:** Perfil profesional detallado de freelancers. Indexado por Geohashes para búsquedas en radio de 5 km.

```typescript
interface FreelancerProfileDocument {
  id: string;                          // Firestore document ID
  userId: string;                      // Referencia al documento padre en /users/
  
  // Identidad profesional
  headline?: string;                   // "Electricista certificado con 5 años"
  bio?: string;                        // Descripción detallada
  skills: string[];                    // ["electricidad", "plomeria"]
  category: string;                    // Categoría principal
  hourlyRate?: number;                 // Tarifa por hora (USD equivalente)
  
  // Portafolio
  portfolioItems: PortfolioItem[];     // Máximo 10 items
  certifications: string[];            // Certificados profesionales
  
  // Disponibilidad y ubicación
  availability: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';
  serviceLocation: {
    lat: number;
    lng: number;
    geohash: string;
    neighborHashes: string[];
    radiusKm: number;                  // Radio de cobertura (default: 5km)
    cityName: string;
  };
  
  // Métricas
  rating: number;                      // 0.0 - 5.0 (promedio)
  totalReviews: number;
  totalJobs: number;
  responseRate: number;                // 0.0 - 1.0 (% de respuestas a chats)
  
  // Estado
  isVerified: boolean;                 // KYC Biométrico aprobado
  status: 'ACTIVE' | 'PAUSED' | 'DELETED';
  
  createdAt: string;
  updatedAt: string;
}
```

**Reglas de Firestore:**
- `read`: Público (para el marketplace).
- `create`: Solo el propio usuario autenticado con rol `freelancer`.
- `update`: Solo el propio usuario. Campos protegidos: `rating`, `totalReviews`, `totalJobs`, `isVerified`, `responseRate`.

### 5.4 Colección `job_vacancies` (Eje 2)

**Propósito:** Vacantes de empleo publicadas por empresas. Postulación con un solo clic y chat en tiempo real integrado.

```typescript
interface JobVacancyDocument {
  id: string;                          // Firestore document ID
  companyId: string;                   // Referencia a /users/{userId} (role=company)
  companyName: string;                 // Denormalizado para queries
  companyLogoUrl?: string;
  
  // Detalle de la vacante
  title: string;                       // "Auxiliar de almacén"
  description: string;                 // Descripción completa
  category: string;                    // "Logística" | "Comercial" etc.
  jobType: 'FULL_TIME' | 'PART_TIME' | 'HOURLY' | 'TEMPORARY' | 'COMMISSION';
  
  // Ubicación
  location: {
    lat?: number;
    lng?: number;
    geohash?: string;
    name: string;                      // "Cúcuta, Norte de Santander"
  };
  
  // Compensación
  salary?: string;                     // "$1,200,000 - $1,500,000 COP"
  salaryMin?: number;
  salaryMax?: number;
  
  // Engagement
  isUrgent: boolean;
  applicantCount: number;
  maxApplicants: number;               // Default: 50
  
  // Estado
  status: 'OPEN' | 'CLOSED' | 'FILLED' | 'EXPIRED';
  
  // Fechas
  postedAt: string;
  expiresAt: string;                   // Auto-expiración
  createdAt: string;
}
```

### 5.5 Colección `service_requests` (Eje 3 — Marketplace Inverso)

**Propósito:** Urgencias de clientes particulares. Permite video adjunto de 10s. Contiene la subcolección de ofertas `bids`.

```typescript
interface ServiceRequestDocument {
  id: string;                          // Firestore document ID
  clientId: string;                    // Referencia a /users/{userId}
  clientName: string;                  // Denormalizado
  
  // Descripción
  title: string;                       // "Reparación de nevera en mi casa"
  description: string;                 // Detalle completo
  category?: string;                   // Clasificada por IA
  subcategory?: string;
  urgency: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  
  // Estado del lifecycle
  status: RequestStatus;               // DRAFT → OPEN → BIDDING → AWARDED → 
                                       // IN_PROGRESS → COMPLETED | CANCELLED
  
  // Multimedia
  mediaUrls: string[];                 // URLs de fotos/videos (video max 10s)
  aiTranscription?: string;            // Transcripción automática del video
  
  // Ubicación
  location: {
    lat: number;
    lng: number;
    geohash: string;
    neighborHashes: string[];
    name: string;
    address?: string;                  // Dirección exacta
  };
  
  // Presupuesto
  budgetMin?: number;                  // En USD equivalente
  budgetMax?: number;
  
  // Licitación (Eje 3 CORE)
  maxBids: number;                     // Límite: 3-5 cotizaciones (INMUTABLE)
  currentBidCount: number;             // Incrementado por cada bid
  awardedBidId?: string;               // ID de la bid ganadora
  biddingClosedAt?: string;            // Timestamp de cierre automático
  
  // Matching IA
  matchedFreelancerIds?: string[];     // IDs de freelancers sugeridos por IA
  aiCategoryConfidence?: number;       // 0.0 - 1.0
  
  // Tiempos
  expiresAt?: string;                  // Auto-close si no hay bids en 24h
  createdAt: string;
  updatedAt: string;
}
```

**Reglas INMUTABLES de Licitación:**
- `maxBids`: Siempre entre 3 y 5. El cliente puede elegir en creación.
- `currentBidCount` >= `maxBids` → `status` cambia a `BIDDING_CLOSED` automáticamente.
- Una vez `BIDDING_CLOSED`, no se aceptan más cotizaciones.

### 5.6 Subcolección `bids` (dentro de `service_requests`)

```typescript
interface BidDocument {
  id: string;
  requestId: string;                   // Padre: /service_requests/{requestId}
  freelancerId: string;                // Referencia a /users/{userId}
  freelancerName: string;              // Denormalizado
  freelancerProfileId: string;
  
  amount: number;                      // Monto cotizado (USD equivalente)
  description: string;                 // "Incluye repuestos y mano de obra"
  estimatedHours?: number;
  estimatedDays?: number;
  
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
  distance?: number;                   // Calculado por Haversine
  
  createdAt: string;
}
```

### 5.7 Subcolección `wallets` (dentro de `users`)

```typescript
interface WalletDocument {
  id: string;                          // Firestore document ID
  userId: string;                      // Padre: /users/{userId}
  
  balance: number;                     // Créditos disponibles (USD equivalente)
  escrowHeld: number;                  // Fondos retenidos en custodia
  totalEarned: number;                 // Total ganado históricamente
  totalSpent: number;                  // Total gastado históricamente
  
  createdAt: string;
  updatedAt: string;
}
```

**Reglas de Firestore:**
- `read`: Solo el dueño (isOwner).
- `create`, `update`, `delete`: **SOLO BACKEND** (Cloud Functions). El frontend tiene acceso de solo lectura.
- Los campos `balance`, `escrowHeld`, `totalEarned`, `totalSpent` se modifican **exclusivamente** dentro de transacciones Firestore atómicas.

### 5.8 Colección `escrows`

```typescript
interface EscrowDocument {
  id: string;
  requestId: string;
  clientId: string;
  freelancerId: string;
  bidId: string;
  amount: number;
  status: 'HELD' | 'RELEASED' | 'REFUNDED';
  
  // QR para release presencial
  qrCode: string;                      // Formato: ANBAY-{escrowId}-{hash}
  qrExpiresAt?: string;
  releasedAt?: string;
  
  createdAt: string;
}
```

**Reglas INMUTABLES:**
- `create`: Solo backend (Cloud Function `createEscrow`).
- `update`: Solo backend (Cloud Function `releaseEscrow`).
- El documento escrow es **inmutable** una vez creado (solo `status` y `releasedAt` pueden cambiar).

---

## 6. Reglas de Negocio y Lógica Core

### 6.1 Límite de Licitación (Eje 3)

```typescript
// REGLA INMUTABLE: Max 3-5 cotizaciones por solicitud
const MIN_BID_LIMIT = 3;
const MAX_BID_LIMIT = 5;

function canAcceptMoreBids(request: ServiceRequestDocument): boolean {
  return request.currentBidCount < request.maxBids;
}

function closeBidding(request: ServiceRequestDocument): void {
  if (request.currentBidCount >= request.maxBids) {
    request.status = 'BIDDING_CLOSED';
    request.biddingClosedAt = new Date().toISOString();
  }
}
```

**Implementación:** Esta lógica se ejecuta en la Cloud Function que maneja la creación de bids. Se usa una transacción Firestore para garantizar atomicidad.

### 6.2 Política de Ghosting (Cron Job)

```
CONDICIÓN: Un profesional consume 1 crédito para cotizar en una service_request.
TRIGGER: El cliente no interactúa ni responde durante 24 horas.
ACCIÓN: Una Cloud Function (scheduled) reembolsa el crédito al wallet del freelancer.
IMPLEMENTACIÓN: Firebase Cloud Functions — pubsub schedule (cada 1 hora).
```

```typescript
// Pseudocódigo del cron job
async function ghostingRefundCron(): Promise<void> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  
  // Buscar bids PENDING donde el cliente no ha respondido en 24h
  const staleBids = await db.collection('service_requests')
    .where('status', '==', 'BIDDING')
    .where('updatedAt', '<', cutoff)
    .get();
  
  for (const bid of staleBids) {
    // Reembolsar crédito al freelancer
    await refundCredit(bid.freelancerId, bid.amount);
    // Marcar bid como WITHDRAWN (reembolsada)
    await bid.ref.update({ status: 'WITHDRAWN' });
  }
}
```

### 6.3 Flujo de Liberación de Pago (Escrow + QR)

```
PASO 1: El cliente acepta una cotización (bid)
  → Stripe retiene el pago en custodia (status: HELD)
  → Se genera un código QR criptográfico único

PASO 2: El profesional completa el servicio presencial
  → El cliente muestra el QR desde su app

PASO 3: El profesional escanea el QR
  → Cloud Function releaseEscrow() se ejecuta
  → Verificación: el freelancerId del escrow === el técnico que escanea
  → Transacción atómica:
    1. Marcar escrow como RELEASED
    2. Acreditar monto al wallet del profesional
    3. Rechazar bids pendientes restantes
    4. Marcar service_request como COMPLETED
    5. Enviar mensaje SYSTEM al chat

PASO 4 (Fallback): Si no se escanea en 72h
  → Reembolso automático al cliente
```

**Formato del QR Code:**
```
ANBAY-{escrowId}-{timestampBase36}{randomBase36}
Ejemplo: ANBAY-abc123def456-LO9K2MXP4R
```

### 6.4 Algoritmo de Ranking

El orden de aparición en búsquedas pasivas se calcula con esta prioridad matemática estricta:

```typescript
interface RankingFactors {
  distanceKm: number;          // 1) Distancia (Haversine)
  kycVerified: boolean;        // 2) Insignia KYC Biométrica
  responseRate: number;        // 3) Tasa de respuesta en chats (0-1)
  rating: number;              // 4) Estrellas de calificación (0-5)
}

function calculateRankingScore(factors: RankingFactors): number {
  // Score compuesto: menor = mejor posición en resultados
  // Los primeros factores tienen peso mayor
  
  const distanceScore = factors.distanceKm * 10;        // Peso: 10x
  const kycScore = factors.kycVerified ? 0 : 50;        // Penalización: 50 puntos
  const responseScore = (1 - factors.responseRate) * 30; // Peso: 30x
  const ratingScore = (5 - factors.rating) * 5;          // Peso: 5x
  
  return distanceScore + kycScore + responseScore + ratingScore;
}
```

**Orden de prioridad (de mayor a menor peso):**

| # | Factor | Peso | Descripción |
|---|--------|------|-------------|
| 1 | Distancia (Geohash) | 10x | Más cerca = mejor posición |
| 2 | KYC Biométrico | 50pt penalización | Sin KYC = posición significativamente peor |
| 3 | Tasa de respuesta | 30x | Más responsivo = mejor posición |
| 4 | Calificación | 5x | Más estrellas = mejor posición |

---

## 7. Mapa de Endpoints API

### 7.1 Autenticación (`/api/auth`)

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| POST | `/api/auth/register` | ❌ | Registro con reCAPTCHA |
| POST | `/api/auth/login` | ❌ | Login con JWT + reCAPTCHA |
| POST | `/api/auth/refresh` | ❌ | Renovar access token |
| POST | `/api/auth/logout` | ❌ | Invalidar sesión |

### 7.2 Freelancers (`/api/freelancers`) — Eje 1

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| GET | `/api/freelancers` | ❌ | Listar freelancers (paginación) |
| GET | `/api/freelancers/nearby` | ❌ | Búsqueda por geohash (radio 5km) |
| GET | `/api/freelancers/[id]` | ❌ | Perfil público |
| GET | `/api/freelancers/me` | ✅ | Perfil propio |
| PUT | `/api/freelancers/me` | ✅ | Actualizar perfil |
| PATCH | `/api/freelancers/[id]/availability` | ✅ | Cambiar disponibilidad |

### 7.3 Tickets / Service Requests (`/api/tickets`) — Eje 3

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| POST | `/api/tickets` | ✅ CLIENT | Crear solicitud de servicio |
| GET | `/api/tickets/[id]` | ✅ | Ver detalle |
| GET | `/api/tickets` (mis tickets) | ✅ | Mis solicitudes |
| PATCH | `/api/tickets/[id]/accept` | ✅ CLIENT | Aceptar una bid |
| PATCH | `/api/tickets/[id]/complete` | ✅ CLIENT | Marcar completado |
| PATCH | `/api/tickets/[id]/cancel` | ✅ | Cancelar ticket |
| POST | `/api/tickets/[id]/bids` | ✅ FREELANCER | Enviar cotización |
| POST | `/api/tickets/[id]/review` | ✅ CLIENT | Dejar reseña |

### 7.4 Jobs (`/api/jobs`) — Eje 2

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| GET | `/api/jobs` | ❌ | Listar vacantes |
| GET | `/api/jobs/[id]` | ❌ | Detalle de vacante |
| GET | `/api/jobs/my` | ✅ CORPORATE | Mis vacantes |
| POST | `/api/jobs/[id]/apply` | ✅ | Postularse (1-click) |
| GET | `/api/jobs/[id]/applications` | ✅ CORPORATE | Ver postulaciones |
| PATCH | `/api/jobs/[id]/applications/[appId]` | ✅ CORPORATE | Actualizar estado |

### 7.5 Pagos (`/api/payments`)

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| POST | `/api/payments/buy-credits` | ✅ | Comprar créditos (Stripe Checkout) |
| POST | `/api/payments/hold-escrow` | ✅ | Retener pago (escrow) |
| POST | `/api/payments/release-escrow` | ✅ | Liberar pago (QR scan) |
| POST | `/api/payments/webhook` | ❌ | Webhook Stripe (firma) |

### 7.6 Wallet (`/api/wallet`)

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| GET | `/api/wallet` | ✅ | Consultar saldo |
| GET | `/api/wallet/credits` | ✅ | Historial de créditos |

### 7.7 Seguridad (`/api/recaptcha`)

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| GET | `/api/recaptcha/verify` | ❌ | Config del cliente |
| POST | `/api/recaptcha/verify` | ❌ | Verificar token Enterprise |

### 7.8 Otros

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| POST | `/api/upload` | ✅ | Subir archivo (KYC, media) |
| GET | `/api/ai/classify` | ✅ | Clasificar texto con IA |
| POST | `/api/ai/ocr` | ✅ | OCR de documento |
| POST | `/api/kyc` | ✅ | Submit KYC |
| GET | `/api/push/vapid-key` | ❌ | Public key VAPID |
| POST | `/api/push/subscribe` | ✅ | Suscribir push |
| GET | `/api/notifications` | ✅ | Listar notificaciones |
| GET | `/api/credits/packages` | ❌ | Paquetes de créditos |
| GET | `/api/reviews/[userId]` | ❌ | Reseñas de un profesional |

---

## 8. Estructura de Directorios

```
anbay-servicios/
│
├── src/                                    # Next.js 16 (BFF + Web PWA)
│   ├── app/
│   │   ├── layout.tsx                      # Root layout (reCAPTCHA script, Inter font)
│   │   ├── page.tsx                        # App shell (mobile container)
│   │   ├── globals.css                     # Design System tokens (CSS vars)
│   │   └── api/                            # API Routes (46 endpoints)
│   │       ├── auth/                       # Login, Register, Refresh, Logout
│   │       ├── freelancers/                # Eje 1 endpoints
│   │       ├── tickets/                    # Eje 3 endpoints
│   │       ├── jobs/                       # Eje 2 endpoints
│   │       ├── payments/                   # Stripe + Escrow
│   │       ├── wallet/                     # Wallet + Credits
│   │       ├── recaptcha/                  # reCAPTCHA Enterprise verify
│   │       ├── upload/                     # File upload
│   │       ├── ai/                         # Vertex AI (classify, OCR)
│   │       ├── kyc/                        # KYC verification
│   │       ├── push/                       # Web Push (VAPID)
│   │       ├── notifications/              # Notification list
│   │       ├── reviews/                    # Reviews
│   │       ├── credits/                    # Credit packages
│   │       ├── chat/                       # Chat rooms + messages
│   │       ├── users/                      # User profile
│   │       └── seed/                       # Database seeder (dev only)
│   │
│   ├── components/
│   │   ├── mobile/                         # Mobile-optimized screens
│   │   │   ├── home-screen.tsx
│   │   │   ├── auth-screens.tsx
│   │   │   ├── explore-screen.tsx
│   │   │   ├── axis-service-screen.tsx     # Eje 1
│   │   │   ├── axis-jobs-screen.tsx        # Eje 2
│   │   │   ├── axis-talent-screen.tsx      # Eje 1 (directory)
│   │   │   ├── jobs-feed-screen.tsx        # Eje 2 feed
│   │   │   ├── bidding-view.tsx            # Eje 3 (bids)
│   │   │   ├── create-request-dialog.tsx   # Eje 3 (new request)
│   │   │   ├── chat-screen.tsx
│   │   │   ├── profile-screen.tsx
│   │   │   ├── my-tickets-screen.tsx
│   │   │   └── bottom-tab-bar.tsx
│   │   ├── ui/                             # shadcn/ui components (43+)
│   │   └── error-boundary.tsx
│   │
│   ├── hooks/                              # React hooks (data layer)
│   │   ├── use-recaptcha.ts               # reCAPTCHA Enterprise client
│   │   ├── use-geolocation.ts             # GPS + Geohash
│   │   ├── use-mobile.ts                  # Mobile detection
│   │   ├── use-push-notifications.ts      # Web Push subscription
│   │   └── use-toast.ts                   # Toast notifications
│   │
│   ├── lib/                                # Server-side utilities
│   │   ├── auth.ts                        # JWT + bcrypt (jose)
│   │   ├── auth-guard.ts                  # requireAuthAsync()
│   │   ├── db.ts                          # Prisma client (SQLite dev)
│   │   ├── recaptcha.ts                   # reCAPTCHA Enterprise client lib
│   │   ├── stripe.ts                      # Stripe singleton + helpers
│   │   ├── google-ai.ts                   # Vertex AI / Gemini client
│   │   ├── geospatial.ts                  # Haversine distance + Geohash
│   │   ├── websocket.ts                   # Socket.IO client
│   │   ├── utils.ts                       # General utilities (cn, etc.)
│   │   └── design-system.ts               # Design tokens (TypeScript)
│   │
│   ├── types/                              # TypeScript type definitions
│   │   ├── firestore-schema.ts            # Firestore document interfaces (CANONICAL)
│   │   └── marketplace.ts                 # App-level types
│   │
│   ├── schemas/                            # Zod validation schemas
│   │   └── index.ts                       # All input/output schemas
│   │
│   ├── store/                              # Zustand stores
│   │   └── marketplace.ts                 # Global state
│   │
│   └── middleware.ts                       # Global API security middleware
│
├── mini-services/                          # Independent microservices
│   ├── firebase-backend/                  # Firebase Cloud Functions
│   │   ├── src/
│   │   │   ├── index.ts                   # Function entry points
│   │   │   ├── config/
│   │   │   │   └── firestore.ts           # Firebase Admin SDK (ADC)
│   │   │   ├── types/
│   │   │   │   └── index.ts              # Firestore types
│   │   │   ├── auth/
│   │   │   │   └── phoneAuth.ts           # Phone auth trigger
│   │   │   ├── wallet/
│   │   │   │   └── escrowManager.ts       # Escrow create + release
│   │   │   ├── kyc/
│   │   │   │   ├── ocrTrigger.ts          # KYC OCR trigger
│   │   │   │   └── documentParser.ts      # Document parsing
│   │   │   ├── ai/
│   │   │   │   ├── categoryClassifier.ts  # AI category classification
│   │   │   │   └── requestMatcher.ts      # AI freelancer matching
│   │   │   ├── geo/
│   │   │   │   ├── geohashUtils.ts        # Geohash encode/decode
│   │   │   │   ├── nearbyQuery.ts         # Nearby search
│   │   │   │   └── locationIndexer.ts     # Auto-index locations
│   │   │   └── push/
│   │   │       └── notificationSender.ts  # Push notification sender
│   │   ├── firestore.rules                # Firestore security rules
│   │   ├── storage.rules                  # Firebase Storage rules
│   │   ├── firebase.json                  # Firebase project config
│   │   └── package.json
│   │
│   └── notification-service/              # Web Push service
│       ├── index.ts                       # Push sender endpoint
│       └── package.json
│
├── prisma/
│   └── schema.prisma                      # SQLite schema (development only)
│
├── public/                                 # Static assets
│   ├── logo.svg
│   ├── sw.js                              # Service Worker (PWA)
│   └── robots.txt
│
├── .env.example                           # Environment variables template
├── ARCHITECTURE.md                        # ← ESTE DOCUMENTO (INMUTABLE)
├── eslint.config.mjs                      # ESLint config (strict)
├── tsconfig.json                          # TypeScript config (strict)
├── tailwind.config.ts                     # Tailwind CSS config
├── next.config.ts                         # Next.js config
└── package.json                            # Dependencies
```

---

## 9. Seguridad y Cumplimiento

### 9.1 Capas de Seguridad

```
CAPA 1: reCAPTCHA Enterprise (Frontend)
  → Score threshold: 0.5
  → Acciones protegidas: LOGIN, REGISTER, KYC_UPLOAD, CREATE_REQUEST, WALLET_CREDITS, BID_SUBMIT
  → Implementación: grecaptcha.enterprise.execute() → POST /api/recaptcha/verify

CAPA 2: JWT Authentication (API Layer)
  → Access token: 24h (HS256, jose library)
  → Refresh token: 7d
  → Middleware: src/middleware.ts (early rejection sin Authorization header)
  → Auth guard: src/lib/auth-guard.ts → requireAuthAsync()

CAPA 3: Firestore Security Rules (Data Layer)
  → Wallet: read-only desde frontend
  → Escrow: inmutable desde frontend
  → KYC: read-only desde frontend
  → Users: solo el propio usuario puede actualizar campos permitidos
  → Implementación: mini-services/firebase-backend/firestore.rules

CAPA 4: Stripe Signature Verification (Payment Layer)
  → Webhook: Verificado con STRIPE_WEBHOOK_SECRET
  → Checkout: Server-side session creation
  → Escrow: Atomic Firestore transactions

CAPA 5: Input Validation (Application Layer)
  → Todos los inputs validados con Zod schemas
  → Regex de email, contraseña (mín. 8 chars, 1 mayúscula, 1 número)
  → Sanitización de strings (XSS prevention via Zod)
```

### 9.2 Headers de Seguridad

Añadidos automáticamente por `src/middleware.ts` a todas las respuestas API:

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
```

### 9.3 Regla Anti-ROTURA de Seguridad

> **Cualquier endpoint que maneje dinero (pagos, créditos, escrow, wallet) DEBE:**
> 1. Verificar JWT (`requireAuthAsync()`)
> 2. Verificar reCAPTCHA Enterprise (`verifyRecaptcha()`)
> 3. Validar input con Zod (`validateBody()`)
> 4. Usar transacciones Firestore para operaciones que modifiquen balance
> 5. Loguear toda operación en la consola con prefijo `[SECURITY]`

---

## 10. Glosario de Tipos y Enumeraciones

### 10.1 Roles de Usuario

```typescript
type UserRole = 'client' | 'freelancer' | 'company';
```

### 10.2 Estados KYC

```typescript
type KYCStatus = 'pending' | 'approved' | 'rejected';
```

### 10.3 Estados de Ticket (Service Request)

```typescript
type RequestStatus =
  | 'DRAFT'
  | 'OPEN'
  | 'BIDDING'
  | 'BIDDING_CLOSED'
  | 'AWARDED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';
```

### 10.4 Estados de Bid

```typescript
type BidStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
```

### 10.5 Estados de Escrow

```typescript
type EscrowStatus = 'HELD' | 'RELEASED' | 'REFUNDED';
```

### 10.6 Tipos de Transacción Wallet

```typescript
type TransactionType =
  | 'CREDIT_PURCHASE'
  | 'BID_PLACED'
  | 'ESCROW_HOLD'
  | 'ESCROW_RELEASE'
  | 'REFUND'
  | 'WITHDRAWAL'
  | 'BONUS';
```

### 10.7 Tipos de Notificación

```typescript
type NotificationType =
  | 'TICKET_NEARBY'
  | 'BID_RECEIVED'
  | 'BID_ACCEPTED'
  | 'BID_REJECTED'
  | 'PAYMENT_RECEIVED'
  | 'KYC_STATUS'
  | 'TICKET_COMPLETED'
  | 'NEW_MESSAGE';
```

### 10.8 Acciones reCAPTCHA Enterprise

```typescript
type RecaptchaAction =
  | 'LOGIN'
  | 'REGISTER'
  | 'KYC_UPLOAD'
  | 'CREATE_REQUEST'
  | 'WALLET_CREDITS'
  | 'BID_SUBMIT';
```

### 10.9 Tipos de Mensaje Chat

```typescript
type MessageType = 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM';
```

---

## Apéndice A: Decisiones Arquitectónicas (ADR)

| ID | Decisión | Alternativas descartadas | Razón |
|----|----------|------------------------|-------|
| ADR-001 | Firestore (NoSQL) vs Prisma (SQL) | Prisma PostgreSQL, Supabase | Geohash nativo, offline sync, escalabilidad COL/VEN |
| ADR-002 | Firebase Auth vs NextAuth | Auth0, Clerk, custom JWT | Phone OTP nativo para COL/VEN, SSO Google |
| ADR-003 | Stripe vs MercadoPago | MercadoPago, PayPal | API más robusta, escrow nativo, soporte COP |
| ADR-004 | reCAPTCHA Enterprise vs v3 | reCAPTCHA v2, hCaptcha, Turnstile | Enterprise ofrece scores más precisos para COL/VEN |
| ADR-005 | Vertex AI (ADC) vs OpenAI API | OpenAI, Anthropic, Gemini API key | ADC = 0 API keys en código, cumple compliance |
| ADR-006 | Socket.IO vs Firestore realtime | FCM, WebSocket nativo | Compatibilidad con gateway Caddy, fallback polling |
| ADR-007 | Light-only (sin dark mode) | Dark mode, auto-detect | Especificación Fresh Minimalist del cliente |

---

## Apéndice B: Checklist de PR (Pull Request)

Todo PR debe verificar:

- [ ] **Tipado:** Cero `any` en el código nuevo (`bun run lint`)
- [ ] **Design System:** Solo colores de la paleta definida (ningún hex hardcoded)
- [ ] **Auth:** Endpoints protegidos usan `requireAuthAsync()`
- [ ] **Validación:** Inputs validados con Zod schemas existentes
- [ ] **reCAPTCHA:** Endpoints sensibles verifican token Enterprise
- [ ] **Firestore:** Nuevos documentos siguen las interfaces de `firestore-schema.ts`
- [ ] **Naming:** Sigue convenciones de nomenclatura (Sección 1.4)
- [ ] **Testing:** Lógica de negocio tiene tests unitarios
- [ ] **i18n:** Textos visibles en español (dominio COL/VEN)
- [ ] **Mobile-first:** Componentes responsivos (mobile → desktop)

---

> **FIN DEL DOCUMENTO**  
> Este documento es INMUTABLE. Los cambios requieren aprobación del Lead Core Maintainer y deben actualizarse tanto este documento como los archivos de código correspondientes.
