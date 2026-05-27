# 🏗️ ARQUITECTURA MAESTRO - PLATAFORMA DE SERVICIOS Y EMPLEO
**Versión:** 2.0 - Ejecutiva  
**Fase:** Desarrollo Full-Stack  
**Mercado Target:** Colombia (Cúcuta) → Venezuela  
**Fecha Creación:** Mayo 2026

---

## 📑 TABLA DE CONTENIDOS
1. [Visión y Estándar del Producto](#visión)
2. [Stack Tecnológico](#stack)
3. [Arquitectura de Sistemas](#arquitectura-sistemas)
4. [Diseño de Base de Datos](#base-datos)
5. [Módulos Funcionales](#módulos)
6. [Seguridad y KYC](#seguridad)
7. [Estructura de Carpetas](#carpetas)
8. [Guía de Implementación](#implementación)

---

## 1. VISIÓN Y ESTÁNDAR DEL PRODUCTO {#visión}

### 1.1 Propósito Core
Crear un **marketplace inverso geolocalizado** que digitaliza la demanda de servicios y oficios en tiempo real, conectando clientes con profesionales verificados en un radio de 5-10 km con máxima seguridad (KYC total) y transaccionalidad en escrow.

### 1.2 Diferenciadores Competitivos
| Diferenciador | Descripción |
|---|---|
| **Marketplace Inverso** | Cliente publica necesidad → Técnicos compiten por cotizar (máx 3-5) |
| **Geolocalización + PostGIS** | Búsqueda por radio geográfico real, no por ciudad |
| **KYC Integrado** | OCR + Liveness + Match Biométrico antes de transaccionar |
| **Transaccionalidad en Escrow** | Pago retenido hasta validación de entrega (Última Milla) |
| **Créditos Prepagados** | Modelo freemium: alertas gratis, cotización cuesta 1 crédito |
| **Chat Integrado + Agendar** | Dentro de la plataforma, < 24h para profesionales |

### 1.3 Estándar Visual (Obligatorio)
```
Modo: Oscuro por defecto
Fondo Principal: #171717
Superficies/Tarjetas: #212121
Tipografía: Inter (única)
Filosofía: Minimalismo extremo, cero ruido visual
Acentos: Solo para CTA, vibrantes pero sutiles
Espaciado: Breathing generous (márgenes y padding amplios)
```

---

## 2. STACK TECNOLÓGICO {#stack}

### 2.1 Frontend Móvil
```
Framework:          React Native (Expo)
Lenguaje:           TypeScript 5+
State Management:   Zustand + Context API
Navegación:         React Navigation v6
Styling:            NativeWind (Tailwind para RN)
Componentes:        Expo + Custom Components
Mapas:              React Native Maps + Google Maps API
Cámara/Biometría:   Expo Camera + Expo LocalAuthentication
Notificaciones:     Expo Notifications (Firebase Cloud Messaging)
Testing:            Jest + React Native Testing Library
```

### 2.2 Backend
```
Runtime:            Node.js 20+ LTS
Framework:          NestJS (Arquitectura escalable)
Lenguaje:           TypeScript
Autenticación:      JWT + Refresh Tokens
Validación:         class-validator + class-transformer
ORM:                Prisma (con soporte PostGIS)
Tiempo Real:        Socket.io (WebSockets)
APIs Externas:      
  - Google Maps Distance API
  - AWS Rekognition (Liveness, Biometría)
  - Stripe/Wompi (Pasarela pagos)
Testing:            Jest + Supertest
Logging:            Winston
```

### 2.3 Base de Datos
```
DBMS:               PostgreSQL 15+
Extensiones:        PostGIS 3.3+ (geoespacial)
                    pgcrypto (encriptación)
                    uuid-ossp (UUIDs)
Backup:             Automated daily snapshots (AWS RDS)
Replicación:        Read replicas en región secundaria
```

### 2.4 Almacenamiento
```
Servicio:           AWS S3 (o Cloudflare R2)
Usos:               Portafolios (fotos)
                    Videos de servicio (máx 10s)
                    Documentos OCR (temporal)
Políticas:          Expiración automática 30 días
                    Encriptación en reposo (KMS)
CDN:                CloudFront (distribución global)
```

### 2.5 Infraestructura
```
Hosting:            AWS EC2 + RDS (producción)
                    Docker + ECS (contenedores)
Dominio:            Route53 (DNS)
SSL/TLS:            AWS Certificate Manager
CI/CD:              GitHub Actions
Monitoreo:          DataDog / CloudWatch
Logs:               AWS CloudWatch Logs
Análisis:           Mixpanel / Amplitude (eventos)
```

---

## 3. ARQUITECTURA DE SISTEMAS {#arquitectura-sistemas}

### 3.1 Diagrama de Capas
```
┌─────────────────────────────────────────────┐
│         CLIENT LAYER (React Native)         │
│  (iOS/Android via Expo - TypeScript)        │
└────────────────────┬────────────────────────┘
                     │
        ┌────────────┴────────────┐
        ↓                         ↓
┌──────────────────┐    ┌─────────────────────┐
│   REST API       │    │   WebSocket Server  │
│   (HTTP/HTTPS)   │    │   (Socket.io)       │
└────────┬─────────┘    └────────┬────────────┘
         │                       │
         └───────────┬───────────┘
                     ↓
         ┌───────────────────────┐
         │  NestJS Backend       │
         │  - Controllers        │
         │  - Services           │
         │  - Middleware         │
         │  - Guards (Auth)      │
         └───────────┬───────────┘
                     │
        ┌────────────┼────────────┐
        ↓            ↓            ↓
    ┌────────┐  ┌─────────┐  ┌──────────┐
    │  Prisma│  │ External│  │ Cache    │
    │  ORM   │  │  APIs   │  │ (Redis)  │
    └────┬───┘  └────┬────┘  └────┬─────┘
         │           │            │
         └─────────┬─────────────┘
                   ↓
         ┌──────────────────────┐
         │  PostgreSQL + PostGIS│
         │  - Users             │
         │  - Tickets           │
         │  - Quotations        │
         │  - Transactions      │
         └──────────────────────┘
```

### 3.2 Patrón MVC en NestJS
```
src/
├── users/
│   ├── users.module.ts
│   ├── users.controller.ts      (HTTP endpoints)
│   ├── users.service.ts         (lógica negocio)
│   ├── dtos/
│   │   ├── create-user.dto.ts
│   │   └── update-user.dto.ts
│   ├── entities/
│   │   └── user.entity.ts
│   └── guards/
│       └── jwt.guard.ts
├── tickets/                     (Módulo principal: Marketplace Inverso)
├── quotations/                  (Cotizaciones de técnicos)
├── transactions/                (Pagos en escrow)
├── kyc/                          (Verificación)
└── common/
    ├── middleware/
    ├── pipes/
    ├── interceptors/
    └── decorators/
```

---

## 4. DISEÑO DE BASE DE DATOS {#base-datos}

### 4.1 Entidades Principales

#### 4.1.1 Users (Usuarios)
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(20) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('CLIENT', 'FREELANCER', 'CORPORATE') NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  profile_photo_url TEXT,
  bio TEXT,
  location GEOGRAPHY(POINT, 4326),  -- PostGIS: Geolocalización (Lat/Long)
  kyc_status ENUM('PENDING', 'VERIFIED', 'REJECTED') DEFAULT 'PENDING',
  kyc_verified_at TIMESTAMP,
  credit_balance DECIMAL(10,2) DEFAULT 0,
  reputation_score FLOAT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE INDEX idx_users_location ON users USING GIST(location);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_kyc_status ON users(kyc_status);
```

#### 4.1.2 KYC Verification
```sql
CREATE TABLE kyc_verification (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_type VARCHAR(50) NOT NULL,  -- 'CEDULA', 'PASSPORT'
  document_number VARCHAR(100) NOT NULL,
  document_photo_url TEXT,
  selfie_photo_url TEXT,
  ocr_extracted_data JSONB,
  liveness_score FLOAT,
  biometric_match_percentage FLOAT,
  verification_status ENUM('PENDING', 'APPROVED', 'REJECTED') DEFAULT 'PENDING',
  rejection_reason TEXT,
  verified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, document_number)
);
```

#### 4.1.3 Freelancer Profiles
```sql
CREATE TABLE freelancer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skills TEXT[] NOT NULL,  -- Array: ['Plomería', 'Reparación Electrodomésticos']
  hourly_rate DECIMAL(10,2),
  availability_status ENUM('AVAILABLE', 'BUSY', 'OFFLINE') DEFAULT 'OFFLINE',
  certifications TEXT[],
  portfolio_videos TEXT[],
  total_jobs_completed INT DEFAULT 0,
  average_rating FLOAT DEFAULT 0,
  response_time_minutes INT,
  service_radius_km INT DEFAULT 10,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_freelancer_skills ON freelancer_profiles USING GIN(skills);
```

#### 4.1.4 Service Tickets (Marketplace Inverso)
```sql
CREATE TABLE service_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(100) NOT NULL,  -- 'Plomería', 'Electricidad', etc
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  location_address TEXT NOT NULL,
  budget_min DECIMAL(10,2),
  budget_max DECIMAL(10,2),
  video_url TEXT,
  status ENUM('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') DEFAULT 'OPEN',
  quotation_limit INT DEFAULT 5,  -- Máximo de cotizaciones permitidas
  quotation_count INT DEFAULT 0,
  preferred_date TIMESTAMP,
  urgency_level ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') DEFAULT 'MEDIUM',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP
);

CREATE INDEX idx_tickets_client_id ON service_tickets(client_id);
CREATE INDEX idx_tickets_location ON service_tickets USING GIST(location);
CREATE INDEX idx_tickets_status ON service_tickets(status);
CREATE INDEX idx_tickets_category ON service_tickets(category);
CREATE INDEX idx_tickets_created_at ON service_tickets(created_at DESC);
```

#### 4.1.5 Quotations (Cotizaciones)
```sql
CREATE TABLE quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES service_tickets(id) ON DELETE CASCADE,
  freelancer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  proposed_price DECIMAL(10,2) NOT NULL,
  estimated_duration_hours INT,
  description TEXT,
  attachments TEXT[],
  status ENUM('SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED') DEFAULT 'SENT',
  accepted_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL '24 hours'),
  UNIQUE(ticket_id, freelancer_id)  -- Un técnico, una cotización por ticket
);

CREATE INDEX idx_quotations_ticket_id ON quotations(ticket_id);
CREATE INDEX idx_quotations_freelancer_id ON quotations(freelancer_id);
CREATE INDEX idx_quotations_status ON quotations(status);
```

#### 4.1.6 Transactions (Transacciones en Escrow)
```sql
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES service_tickets(id) ON DELETE CASCADE,
  quotation_id UUID NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES users(id),
  freelancer_id UUID NOT NULL REFERENCES users(id),
  amount DECIMAL(10,2) NOT NULL,
  platform_fee_percentage FLOAT DEFAULT 0.15,  -- 15%
  freelancer_amount DECIMAL(10,2),
  status ENUM('ESCROW', 'RELEASED', 'REFUNDED', 'DISPUTED') DEFAULT 'ESCROW',
  payment_method VARCHAR(50),  -- 'CREDIT_CARD', 'WALLET', 'BANK'
  stripe_payment_intent_id VARCHAR(255),
  released_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_transactions_client_id ON transactions(client_id);
CREATE INDEX idx_transactions_freelancer_id ON transactions(freelancer_id);
CREATE INDEX idx_transactions_status ON transactions(status);
```

#### 4.1.7 Chat Messages
```sql
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES service_tickets(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id),
  receiver_id UUID NOT NULL REFERENCES users(id),
  content TEXT NOT NULL,
  attachment_url TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_chat_ticket_id ON chat_messages(ticket_id);
CREATE INDEX idx_chat_sender_id ON chat_messages(sender_id);
CREATE INDEX idx_chat_is_read ON chat_messages(is_read);
CREATE INDEX idx_chat_created_at ON chat_messages(created_at DESC);
```

#### 4.1.8 Reviews & Ratings
```sql
CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id),
  reviewee_id UUID NOT NULL REFERENCES users(id),
  rating INT CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  is_verified_transaction BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_reviews_reviewee_id ON reviews(reviewee_id);
CREATE INDEX idx_reviews_transaction_id ON reviews(transaction_id);
```

#### 4.1.9 Credit Transactions
```sql
CREATE TABLE credit_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  transaction_type ENUM('PURCHASE', 'SPEND', 'REFUND', 'BONUS') NOT NULL,
  amount INT NOT NULL,
  description TEXT,
  related_quotation_id UUID REFERENCES quotations(id),
  balance_before INT,
  balance_after INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_credit_transactions_user_id ON credit_transactions(user_id);
CREATE INDEX idx_credit_transactions_created_at ON credit_transactions(created_at DESC);
```

---

## 5. MÓDULOS FUNCIONALES {#módulos}

### 5.1 Módulo KYC (Seguridad)
**Responsable:** Verificación de identidad antes de transaccionar
- OCR de cédula/passport
- Liveness Detection (video en vivo)
- Match biométrico (rostro vs documento)
- Guardado encriptado de datos
- Estado de verificación en perfil

### 5.2 Módulo Marketplace Inverso (Core)
**Responsable:** Lógica central de licitación geoespacial
- Crear ticket de servicio
- Adjuntar video (máx 10s)
- Notificación push a técnicos en radio (PostGIS)
- Limitar cotizaciones (máx 5)
- Mostrar cotizaciones al cliente

### 5.3 Módulo Escaparate (Freelancers)
**Responsable:** Perfiles de profesionales
- Tarjeta digital
- Habilidades y portafolio
- Disponibilidad en vivo
- Puntuación de reputación

### 5.4 Módulo B2B (Corporativos)
**Responsable:** Publicación de vacantes rápidas
- Crear vacante inmediata
- Chat para agendar
- Cierre < 24h

### 5.5 Módulo Créditos (Economía)
**Responsable:** Sistema prepagado
- Compra de créditos
- Descuento al cotizar (1 crédito = 1 cotización)
- Historial de transacciones
- Recargas automáticas

### 5.6 Módulo Transaccionalidad (Escrow)
**Responsable:** Pagos seguros
- Retención de fondos hasta entrega
- Validación de "Última Milla"
- Liberación automática
- Disputa y reembolso

### 5.7 Módulo Chat + Notificaciones
**Responsable:** Comunicación en vivo
- Chat bidireccional (Socket.io)
- Push Notifications
- Historial persistente
- Agendar citas desde chat

---

## 6. SEGURIDAD Y KYC {#seguridad}

### 6.1 Flujo KYC Completo
```
1. Usuario registra email/teléfono
   ↓
2. Usuario intenta hacer transacción (cotizar/solicitar)
   ↓
3. Sistema activa muro KYC:
   a) OCR de documento (Cédula/Passport)
      - AWS Textract o Cloudinary OCR
      - Extrae: Nombre, apellido, número, fecha nacimiento
   b) Liveness Detection
      - AWS Rekognition (DetectFaces)
      - Captura foto en vivo con cámara
      - Valida que sea una persona viva
   c) Match Biométrico
      - Compara rostro en vivo vs foto del documento
      - Umbral mínimo: 85% coincidencia
   ↓
4. Si todo verifica: kyc_status = VERIFIED
5. Si falla: kyc_status = REJECTED + motivo
6. Cliente ve validación de técnico antes de abrir puerta (Última Milla)
```

### 6.2 Encriptación y Privacidad
- **Contraseñas:** bcrypt (costo 12)
- **Documentos:** Encriptación AES-256 antes de guardar en S3
- **Pagos:** PCI-DSS compliance con Stripe
- **Datos Personales:** GDPR-ready (derecho al olvido)

---

## 7. ESTRUCTURA DE CARPETAS {#carpetas}

### 7.1 Monorepo Layout
```
plataforma-servicios/
├── 📁 apps/
│   ├── 📁 mobile/                    (React Native + Expo)
│   │   ├── app.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── screens/
│   │   │   │   ├── Auth/
│   │   │   │   ├── Home/
│   │   │   │   ├── SearchService/
│   │   │   │   ├── ServiceDetail/
│   │   │   │   ├── Quotations/
│   │   │   │   ├── Payment/
│   │   │   │   ├── Chat/
│   │   │   │   ├── Profile/
│   │   │   │   └── KYC/
│   │   │   ├── components/
│   │   │   │   ├── Button.tsx
│   │   │   │   ├── Card.tsx
│   │   │   │   ├── Modal.tsx
│   │   │   │   └── ...
│   │   │   ├── navigation/
│   │   │   ├── store/               (Zustand)
│   │   │   ├── services/            (API calls)
│   │   │   ├── hooks/
│   │   │   ├── theme/               (#171717, #212121, Inter)
│   │   │   ├── utils/
│   │   │   └── types/
│   │   └── package.json
│   │
│   └── 📁 backend/                  (NestJS)
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   ├── 📁 modules/
│       │   │   ├── auth/
│       │   │   │   ├── auth.module.ts
│       │   │   │   ├── auth.controller.ts
│       │   │   │   ├── auth.service.ts
│       │   │   │   ├── dtos/
│       │   │   │   │   ├── login.dto.ts
│       │   │   │   │   └── register.dto.ts
│       │   │   │   └── guards/
│       │   │   │       └── jwt.guard.ts
│       │   │   ├── users/
│       │   │   │   ├── users.module.ts
│       │   │   │   ├── users.controller.ts
│       │   │   │   ├── users.service.ts
│       │   │   │   ├── entities/
│       │   │   │   └── dtos/
│       │   │   ├── kyc/
│       │   │   │   ├── kyc.module.ts
│       │   │   │   ├── kyc.controller.ts
│       │   │   │   ├── kyc.service.ts
│       │   │   │   └── strategies/
│       │   │   │       ├── ocr.strategy.ts
│       │   │   │       ├── liveness.strategy.ts
│       │   │   │       └── biometric.strategy.ts
│       │   │   ├── tickets/
│       │   │   │   ├── tickets.module.ts
│       │   │   │   ├── tickets.controller.ts
│       │   │   │   ├── tickets.service.ts
│       │   │   │   ├── gateways/
│       │   │   │   │   └── tickets.gateway.ts (WebSocket)
│       │   │   │   └── services/
│       │   │   │       └── geolocation.service.ts (PostGIS)
│       │   │   ├── quotations/
│       │   │   ├── transactions/
│       │   │   ├── credits/
│       │   │   ├── chat/
│       │   │   │   ├── chat.module.ts
│       │   │   │   ├── chat.gateway.ts (Socket.io)
│       │   │   │   └── chat.service.ts
│       │   │   └── reviews/
│       │   ├── 📁 common/
│       │   │   ├── middleware/
│       │   │   │   ├── logger.middleware.ts
│       │   │   │   └── request-id.middleware.ts
│       │   │   ├── pipes/
│       │   │   │   └── validation.pipe.ts
│       │   │   ├── interceptors/
│       │   │   │   └── response.interceptor.ts
│       │   │   ├── decorators/
│       │   │   │   ├── current-user.decorator.ts
│       │   │   │   └── public.decorator.ts
│       │   │   ├── exceptions/
│       │   │   │   └── custom-exceptions.ts
│       │   │   └── constants/
│       │   ├── 📁 config/
│       │   │   ├── database.config.ts
│       │   │   ├── jwt.config.ts
│       │   │   └── aws.config.ts
│       │   ├── 📁 prisma/
│       │   │   ├── schema.prisma
│       │   │   └── migrations/
│       │   └── types/
│       ├── test/
│       ├── docker/
│       │   └── Dockerfile
│       ├── tsconfig.json
│       ├── package.json
│       └── .env.example
│
└── 📁 packages/                     (Código compartido)
    ├── shared-types/
    │   └── index.ts
    └── shared-utils/
        └── index.ts

.env.example
.gitignore
docker-compose.yml
README.md
```

---

## 8. GUÍA DE IMPLEMENTACIÓN {#implementación}

### 8.1 Phase 1: Core Setup (Semana 1-2)
- [ ] Inicializar monorepo con pnpm
- [ ] Configurar NestJS backend
- [ ] Configurar React Native + Expo mobile
- [ ] Setup PostgreSQL + PostGIS
- [ ] Configurar autenticación JWT
- [ ] Implementar esquema de BD (Prisma migrations)

### 8.2 Phase 2: KYC (Semana 3-4)
- [ ] Integrar AWS Rekognition
- [ ] Implementar OCR
- [ ] Implementar Liveness Detection
- [ ] Endpoint POST /kyc/verify
- [ ] Pantalla KYC en app móvil

### 8.3 Phase 3: Marketplace Inverso (Semana 5-6)
- [ ] Servicio PostGIS para geolocalización
- [ ] Crear ticket de servicio
- [ ] Notificación push a técnicos
- [ ] Limite de cotizaciones (máx 5)
- [ ] WebSocket para actualización en vivo

### 8.4 Phase 4: Cotizaciones + Chat (Semana 7-8)
- [ ] CRUD de cotizaciones
- [ ] Chat en tiempo real (Socket.io)
- [ ] Agendar citas desde chat
- [ ] Ratings bidireccionales

### 8.5 Phase 5: Transaccionalidad (Semana 9-10)
- [ ] Integración Stripe/Wompi
- [ ] Sistema escrow
- [ ] Liberación automática
- [ ] Disputa y reembolso

### 8.6 Phase 6: Créditos (Semana 11-12)
- [ ] Sistema de créditos prepagados
- [ ] Compra de créditos
- [ ] Historial de transacciones
- [ ] Recargas automáticas

---

## 9. CHECKLIST DE CONFIGURACIÓN

### 9.1 Antes de Código
- [ ] Crear repositorio Git (GitHub/GitLab)
- [ ] Configurar CI/CD (GitHub Actions)
- [ ] Solicitar credenciales AWS
- [ ] Solicitar acceso a Google Cloud (Maps, Rekognition)
- [ ] Crear cuenta Stripe (sandbox)
- [ ] Configurar variables de entorno (.env)

### 9.2 Dependencias Críticas
```json
{
  "backend": {
    "@nestjs/core": "^10.0.0",
    "@nestjs/common": "^10.0.0",
    "typescript": "^5.0.0",
    "prisma": "^5.0.0",
    "@prisma/client": "^5.0.0",
    "socket.io": "^4.0.0",
    "jsonwebtoken": "^9.0.0",
    "bcrypt": "^5.1.0",
    "aws-sdk": "^2.1000.0",
    "stripe": "^12.0.0"
  },
  "mobile": {
    "react-native": "^0.73.0",
    "expo": "^50.0.0",
    "typescript": "^5.0.0",
    "zustand": "^4.4.0",
    "axios": "^1.4.0",
    "@react-navigation/native": "^6.1.0"
  }
}
```

---

## 10. MÉTRICAS DE ÉXITO

| Métrica | Target | Descripción |
|---|---|---|
| Tiempo creación ticket | < 30s | Usuario crea ticket sin fricciones |
| Latencia notificación | < 2s | Técnico recibe push en vivo |
| Tasa de KYC | > 95% | Usuarios verificados exitosamente |
| Escrow release | < 24h | Liberación automática después de confirmación |
| Chat response time | < 5min | Tiempo promedio respuesta en chat |
| Uptime | 99.9% | SLA de disponibilidad |

---

**Próximos pasos:** Revisar este documento con el equipo y ajustar cronograma según recursos disponibles.

