# 📦 MÓDULOS FUNCIONALES - ESPECIFICACIÓN DETALLADA

## ÍNDICE
1. [Módulo KYC](#módulo-kyc)
2. [Módulo Marketplace Inverso](#módulo-marketplace-inverso)
3. [Módulo Escaparate](#módulo-escaparate)
4. [Módulo B2B](#módulo-b2b)
5. [Módulo Créditos](#módulo-créditos)
6. [Módulo Transaccionalidad](#módulo-transaccionalidad)
7. [Módulo Chat](#módulo-chat)
8. [Módulo Reviews](#módulo-reviews)

---

## MÓDULO KYC {#módulo-kyc}

### Responsabilidad
Verificar identidad del usuario antes de permitir acciones transaccionales. **Muro de seguridad obligatorio pero desactivado hasta la primera transacción.**

### Flujo Completo
```
Usuario registra email/teléfono
        ↓
Usuario intenta crear ticket O cotizar
        ↓
Sistema valida: ¿kyc_status != VERIFIED?
        ↓
SÍ → Mostrar pantalla KYC
NO → Permitir acción
        ↓
FLUJO KYC (4 pasos):

1️⃣ CAPTURA DE DOCUMENTO
   - Usuario selecciona tipo (Cédula/Pasaporte)
   - Escanea frente + reverso con cámara
   - Sistema aplica OCR (AWS Textract)
   - Extrae: Nombre, apellidos, número, fecha nacimiento
   ✅ Validar formato documento
   ✅ Guardaa encriptado en S3

2️⃣ LIVENESS DETECTION
   - Usuario toma selfie en vivo
   - AWS Rekognition: DetectFaces()
   - Valida que sea rostro humano real (no foto)
   - Umbral mínimo: 99% confianza
   ✅ Guardar foto en S3
   ✅ Extraer puntos faciales

3️⃣ BIOMETRIC MATCH
   - Comparar rostro en vivo vs rostro en documento
   - AWS Rekognition: CompareFaces()
   - Calcular % de coincidencia
   - Umbral mínimo: 85% coincidencia
   ✅ Guardar score en BD
   ✅ Si < 85%: mostrar "Toma otra foto"

4️⃣ VALIDACIÓN FINAL
   - Mostrar resumen de verificación
   - "Documentnto verificado, listo para transaccionar"
   - Marcar kyc_status = VERIFIED
   - Guardar kyc_verified_at = CURRENT_TIMESTAMP
   ✅ Notificar al usuario
   ✅ Liberar acceso a plataforma
```

### Endpoints Backend
```
POST /api/v1/kyc/start
  Inicia proceso KYC, retorna sesión temporal

POST /api/v1/kyc/upload-document
  body: { documentType, frontImage, backImage }
  Aplica OCR, extrae datos

POST /api/v1/kyc/upload-selfie
  body: { selfieImage }
  Aplica Liveness Detection, compara con documento

GET /api/v1/kyc/status
  Retorna estado actual de verificación

DELETE /api/v1/kyc/reset
  Reset KYC para reintentar (Admin only)
```

### Modelos de Base de Datos
```
KYCVerification {
  id: UUID
  userId: UUID (FK)
  documentType: 'CEDULA' | 'PASSPORT'
  documentNumber: String (UNIQUE con userId)
  documentPhotoUrl: String
  selfiePhotoUrl: String
  ocrExtractedData: JSON
  livenessScore: Float (0-1)
  biometricMatchPercentage: Float (0-100)
  verificationStatus: 'PENDING' | 'APPROVED' | 'REJECTED'
  rejectionReason: String?
  verifiedAt: DateTime?
  createdAt: DateTime
  updatedAt: DateTime
}
```

### Componentes React Native
```
screens/KYC/
├── KYCStartScreen.tsx        (Intro)
├── DocumentScanScreen.tsx    (Captura documento)
├── SelfieScanScreen.tsx      (Captura rostro)
├── VerificationScreen.tsx    (Mostrar resultado)
└── hooks/useKYCFlow.ts       (Lógica compartida)
```

### Seguridad
- ✅ OCR data: AES-256 antes de guardar en S3
- ✅ Selfie: No guardar permanentemente (borrar 30 días)
- ✅ Documento: Encriptado en S3, no accesible desde cliente
- ✅ GDPR: Usuario puede solicitar borrado de documentos

### Métricas de Éxito
| Métrica | Target |
|---|---|
| Tasa aprobación | > 95% |
| Tiempo proceso | < 3 min |
| Intentos fallidos | < 2% |
| Falsos positivos | < 1% |

---

## MÓDULO MARKETPLACE INVERSO {#módulo-marketplace-inverso}

### Responsabilidad
**EL NÚCLEO DE LA PLATAFORMA.** Cliente publica necesidad, sistema notifica a técnicos cercanos, máximo 5 cotizaciones compiten por el trabajo.

### Flujo Completo
```
CLIENTE:
1. Crea ticket "Necesito un servicio"
2. Adjunta video de 10s (contexto visual)
3. Sistema obtiene ubicación con GPS
4. Backend calcula técnicos en radio 5-10 km
5. WebSocket emite notificación push instantánea
6. Cliente espera cotizaciones (máx 5)
7. Selecciona mejor oferta
8. Abre chat con técnico elegido
9. Agendan cita

TÉCNICO:
1. Recibe push notification (sin abrir app, badge)
2. Abre app → Ve ticket en feed
3. Revisa detalles + foto + video
4. Envía cotización (descuenta 1 crédito)
5. Espera respuesta del cliente
6. Si acepta → Chat + confirmación
7. Se presenta en ubicación (cliente valida KYC del técnico)
8. Realiza servicio
9. Cliente confirma entrega ("Última Milla")
10. Pago liberado desde escrow
11. Opcionalmente: deja reseña
```

### Endpoints Backend
```
POST /api/v1/tickets
  body: { title, description, category, location, budget, video }
  Crea ticket, emite WebSocket a técnicos cercanos
  Retorna: { id, quotationCount, status }

GET /api/v1/tickets/:id
  Retorna detalles del ticket

GET /api/v1/tickets/:id/quotations
  Retorna cotizaciones recibidas (solo para cliente)

PATCH /api/v1/tickets/:id
  Actualizar estado, cancelar ticket

GET /api/v1/tickets/nearby
  Retorna tickets abiertos en radio de usuario (técnicos)
  Query: { lat, lng, radiusKm=10, category }
```

### Geolocalización con PostGIS
```sql
-- Encontrar técnicos en radio 10 km de un ticket
SELECT 
  u.id, 
  u."firstName",
  u."email",
  fp."availabilityStatus",
  ST_Distance(
    ST_Point(t."longitude", t."latitude")::geography,
    ST_Point(u."longitude", u."latitude")::geography
  ) / 1000 as distance_km
FROM users u
INNER JOIN "FreelancerProfile" fp ON u.id = fp."userId"
INNER JOIN service_tickets t ON t.id = $1
WHERE 
  ST_DWithin(
    ST_Point(t."longitude", t."latitude")::geography,
    ST_Point(u."longitude", u."latitude")::geography,
    10000  -- 10 km en metros
  )
  AND u."kycStatus" = 'VERIFIED'
  AND u."role" = 'FREELANCER'
  AND fp."availabilityStatus" != 'OFFLINE'
  AND u."isActive" = true
ORDER BY ST_Distance(
  ST_Point(t."longitude", t."latitude")::geography,
  ST_Point(u."longitude", u."latitude")::geography
)
LIMIT 20;
```

### WebSocket Events (Socket.io)
```typescript
// Servidor emite a técnicos cercanos
io.to(`freelancers_${category}_${radiusZone}`)
  .emit('new_ticket', {
    ticketId,
    title,
    distance,
    budget,
    urgency,
    videoUrl,
  });

// Cliente escucha nuevas cotizaciones
socket.on('new_quotation', (quotation) => {
  // Mostrar cotización en interfaz
});

// Técnico se suscribe a su zona
socket.emit('join_zone', { lat, lng, category, radiusKm });
```

### Límite de Cotizaciones
```javascript
// Al crear cotización #6:
if (ticket.quotationCount >= ticket.quotationLimit) {
  throw new HttpException(
    'This ticket has reached the quotation limit',
    HttpStatus.BAD_REQUEST
  );
}

// Incrementar contador
ticket.quotationCount++;
if (ticket.quotationCount >= ticket.quotationLimit) {
  // Cerrar a nuevas cotizaciones
  // Notificar al cliente: "5 técnicos ya cotizaron"
}
```

### Modelos BD
```
ServiceTicket {
  id: UUID
  clientId: UUID
  title: String
  description: String
  category: String
  latitude: Float
  longitude: Float
  budgetMin: Decimal?
  budgetMax: Decimal?
  videoUrl: String? (S3 URL, expira 30 días)
  quotationLimit: Int = 5
  quotationCount: Int = 0
  status: OPEN | IN_PROGRESS | COMPLETED | CANCELLED
  createdAt: DateTime
  completedAt: DateTime?
}

Quotation {
  id: UUID
  ticketId: UUID
  freelancerId: UUID
  proposedPrice: Decimal
  estimatedDurationHours: Int?
  description: String?
  status: SENT | ACCEPTED | REJECTED | EXPIRED
  expiresAt: DateTime (24h desde creación)
  createdAt: DateTime
}
```

### Pantalla Mobile - Listar Tickets Cercanos
```
[Mapa con pins de tickets]
[Distancia a cada uno]
[Filtrar por categoría]
[Filtrar por urgencia]

Al tocar ticket:
├── Ver detalles
├── Ver video (10s)
├── Ver ubicación
├── Ver presupuesto
└── [ENVIAR COTIZACIÓN] ← Descuenta 1 crédito
```

### Métricas de Éxito
| Métrica | Target |
|---|---|
| Tiempo notificación | < 2s |
| Técnicos notificados/ticket | 10-20 |
| Tasa respuesta (cotización) | > 60% |
| Tiempo primer cotización | < 5 min |
| Aceptación de cotización | 1 de cada 5 |

---

## MÓDULO ESCAPARATE {#módulo-escaparate}

### Responsabilidad
Mostrar perfil de freelancers (tarjeta digital), permitiendo búsqueda y contacto directo.

### Flujo
```
Cliente busca "Plomería"
        ↓
Sistema lista freelancers verificados en su zona
        ↓
Muestra tarjeta digital:
├── Foto
├── Nombre + calificación
├── Habilidades
├── Portafolio (videos de trabajos)
├── Disponibilidad
├── Distancia
└── [VER PERFIL] [CONTACTAR]

Al ver perfil completo:
├── Biorafía
├── Histórico de trabajos (no detalles privados)
├── Reseñas verificadas
├── Disponibilidad actual
└── [SOLICITAR SERVICIO] ← Crea ticket "custom"
```

### Endpoints Backend
```
GET /api/v1/freelancers
  Query: { lat, lng, radius, skill, rating }
  Retorna lista de freelancers cercanos

GET /api/v1/freelancers/:id
  Retorna perfil completo del freelancer

GET /api/v1/freelancers/:id/portfolio
  Retorna videos/trabajos realizados

GET /api/v1/freelancers/:id/reviews
  Retorna reseñas (solo post-transacción)

PATCH /api/v1/freelancers/me
  Actualizar perfil del freelancer (auth required)
```

### Modelos BD
```
FreelancerProfile {
  id: UUID
  userId: UUID
  skills: String[] (tags)
  hourlyRate: Decimal?
  certifications: String[]
  portfolioVideos: String[] (S3 URLs)
  availabilityStatus: AVAILABLE | BUSY | OFFLINE
  serviceRadiusKm: Int
  responseTimeMinutes: Int?
  totalJobsCompleted: Int
  averageRating: Float (0-5)
}
```

### Pantalla Mobile
```
[BUSCAR] (search bar)
  └── Filtros: Habilidad, Distancia, Rating

[RESULTADOS]
  ├── Card 1 (Freelancer)
  │   ├── [Foto]
  │   ├── Nombre + ⭐4.8
  │   ├── "Plomería • Electricidad"
  │   ├── "3.2 km"
  │   └── [VER PERFIL] [CHAT]
  ├── Card 2
  └── ...
```

---

## MÓDULO B2B {#módulo-b2b}

### Responsabilidad
Corporativos publican vacantes inmediatas y reciben candidatos en < 24h.

### Flujo
```
Empresa logueada → [PUBLICAR VACANTE]
        ↓
Form: Puesto, descripción, salario, ubicación
        ↓
Sistema notifica a freelancers con skill match
        ↓
Freelancers se postulan (envían CV/link perfil)
        ↓
Chat integrado para agendar entrevista
        ↓
Cierre < 24h
```

### Endpoints Backend
```
POST /api/v1/job-postings
  body: { title, description, salary, location, skills }
  Auth: CORPORATE role
  Retorna: { id, status }

GET /api/v1/job-postings/:id/applications
  Listar postulantes

POST /api/v1/job-postings/:id/schedule
  Agendar entrevista en chat
```

### Modelos BD
```
JobPosting {
  id: UUID
  corporateId: UUID
  title: String
  description: String
  salary: Decimal
  location: String
  requiredSkills: String[]
  status: OPEN | CLOSED | FILLED
  createdAt: DateTime
  expiresAt: DateTime (24h)
}

JobApplication {
  id: UUID
  jobPostingId: UUID
  freelancerId: UUID
  status: SUBMITTED | INTERVIEWED | REJECTED | HIRED
  createdAt: DateTime
}
```

---

## MÓDULO CRÉDITOS {#módulo-créditos}

### Responsabilidad
Economía de prepago: comprar créditos → gastar al cotizar → recargar automático.

### Flujo
```
Freelancer sin créditos
        ↓
[COMPRAR CRÉDITOS]
        ↓
Selecciona paquete:
├── 5 créditos = $5 USD
├── 25 créditos = $20 USD (descuento 20%)
├── 100 créditos = $70 USD (descuento 30%)
└── ...

        ↓
Paga con Stripe
        ↓
Créditos añadidos a wallet
        ↓
Envía cotización → -1 crédito (gasto automático)
        ↓
Si créditos < 5 → Ofrecer recarga automática
        ↓
Si transacción completada → Opcionalmente: reembolso 1 crédito (bonus)
```

### Endpoints Backend
```
GET /api/v1/credits/balance
  Retorna saldo actual del usuario

GET /api/v1/credits/packages
  Retorna paquetes disponibles

POST /api/v1/credits/purchase
  body: { packageId }
  Retorna Stripe session URL

POST /api/v1/credits/refund
  Reembolsar créditos (transacción completada)

GET /api/v1/credits/history
  Histórico de transacciones de créditos
```

### Modelos BD
```
CreditTransaction {
  id: UUID
  userId: UUID
  transactionType: PURCHASE | SPEND | REFUND | BONUS
  amount: Int
  description: String?
  relatedQuotationId: UUID?
  balanceBefore: Int
  balanceAfter: Int
  createdAt: DateTime
}
```

### Reglas de Créditos
```
- Crear ticket: GRATIS
- Enviar cotización: -1 crédito
- Cotización expirada (24h): +1 crédito (devolución automática)
- Transacción completada: +1 crédito bonus (opcional)
- Saldo mínimo: 0 (no permitir negativos)
- Compra paquetes: Mediante Stripe
```

---

## MÓDULO TRANSACCIONALIDAD {#módulo-transaccionalidad}

### Responsabilidad
Pagos seguros en escrow, liberación tras validación de entrega ("Última Milla").

### Flujo
```
Cliente acepta cotización
        ↓
Sistema retiene dinero en escrow (Stripe)
        ↓
Transacción status = ESCROW
        ↓
Técnico se presenta en ubicación
        ↓
Cliente valida KYC del técnico (protocolo Última Milla)
        ↓
Técnico realiza servicio
        ↓
Cliente confirma: "Servicio completado"
        ↓
Sistema libera pago automáticamente
        ↓
Transacción status = RELEASED
        ↓
Dinero llega a cuenta del técnico (Stripe payout)
        ↓
Ambos pueden dejar reseña
```

### Endpoints Backend
```
POST /api/v1/transactions/accept-quotation
  body: { quotationId }
  Auth: CLIENT
  Crea transacción en escrow, genera Stripe intent

GET /api/v1/transactions/:id
  Retorna detalles de transacción

POST /api/v1/transactions/:id/confirm-completion
  Cliente confirma entrega
  Libera fondo automáticamente

POST /api/v1/transactions/:id/dispute
  Cliente abre disputa por incumplimiento
  Congela fondos, requiere investigación

GET /api/v1/transactions/history
  Histórico de transacciones del usuario
```

### Modelos BD
```
Transaction {
  id: UUID
  ticketId: UUID
  quotationId: UUID (UNIQUE)
  clientId: UUID
  freelancerId: UUID
  amount: Decimal
  platformFeePercentage: Float = 0.15 (15%)
  freelancerAmount: Decimal
  paymentMethod: CREDIT_CARD | WALLET | BANK
  stripePaymentIntentId: String
  status: ESCROW | RELEASED | REFUNDED | DISPUTED
  disputeReason: String?
  releasedAt: DateTime?
  createdAt: DateTime
}
```

### Flujo Stripe
```
1. Cliente acepta cotización
   → Crear Payment Intent (cantidad + metadata)
   → Retornar client_secret a mobile app

2. Mobile captura tarjeta
   → confirm() en cliente
   → Stripe valida y retiene (status: requires_action o succeeded)

3. Cliente confirma entrega
   → POST /api/v1/transactions/:id/confirm-completion
   → Backend captura pago: stripe.paymentIntents.capture()
   → Status = RELEASED

4. Payout automático (daily)
   → Stripe transfiere a cuenta bancaria del freelancer
```

### Comisión de Plataforma
```
- Transacción de $100
- Comisión: 15% = $15
- Freelancer recibe: $85
- Plataforma retiene: $15

Formula:
freelancerAmount = amount * (1 - platformFeePercentage)
```

### Métricas
| Métrica | Target |
|---|---|
| Tiempo confirmación | < 5 min |
| Tasa disputa | < 2% |
| Resolución disputa | < 3 días |
| Payout exitoso | > 99% |

---

## MÓDULO CHAT {#módulo-chat}

### Responsabilidad
Comunicación en tiempo real entre cliente y técnico, agendar citas, coordinar detalles.

### Flujo
```
Cliente aceptó cotización
        ↓
Chat se activa automáticamente (con el técnico)
        ↓
Ambos ven lista de chats activos (con avatares, último mensaje)
        ↓
Pueden:
├── Enviar mensajes de texto
├── Compartir fotos/documentos
├── Agendar cita
│   ├── Proponer fecha/hora
│   ├── Técnico confirma
│   └── Calendario actualizado
├── Ver perfil del otro
└── Llamar (futuro: VoIP)
```

### Endpoints Backend
```
POST /api/v1/chat/:ticketId/messages
  body: { content, attachmentUrl? }
  Emite WebSocket a ambas partes

GET /api/v1/chat/:ticketId/messages
  Query: { limit, offset }
  Retorna histórico paginado

GET /api/v1/chat/conversations
  Retorna lista de chats activos (con último mensaje)

POST /api/v1/chat/:ticketId/schedule
  body: { proposedDate, proposedTime }
  Proponer fecha de cita

PATCH /api/v1/chat/:ticketId/confirm-schedule
  Confirmar fecha propuesta
```

### WebSocket Events
```typescript
// Cliente envía mensaje
socket.emit('message', {
  ticketId,
  content,
  attachmentUrl?,
  timestamp
});

// Servidor emite a ambas partes
io.to(`chat_${ticketId}`)
  .emit('new_message', {
    senderId,
    senderName,
    content,
    timestamp,
    isRead: false
  });

// Marcar como leído
socket.emit('mark_as_read', { ticketId });
io.to(`chat_${ticketId}`)
  .emit('message_read', { ticketId });
```

### Modelos BD
```
ChatMessage {
  id: UUID
  ticketId: UUID
  senderId: UUID
  receiverId: UUID
  content: String
  attachmentUrl: String?
  isRead: Boolean
  readAt: DateTime?
  createdAt: DateTime
}
```

### Pantalla Mobile
```
[CHAT HEADER]
  ├── Avatar del otro
  ├── Nombre
  ├── "Activo hace X minutos"
  └── [⋯] (Opciones)

[MENSAJES]
  ├── Mensaje 1 (yo, derecha, azul)
  ├── Mensaje 2 (otro, izquierda, gris)
  ├── Timestamp separador
  └── ...

[AGENDAR CITA]
  ├── [📅 AGENDAR]
  └── Mostrar calendario

[INPUT]
  ├── [+] Adjuntar
  ├── Campo de texto
  ├── [📎] Compartir ubicación
  └── [►] Enviar
```

---

## MÓDULO REVIEWS {#módulo-reviews}

### Responsabilidad
Reseñas bidireccionales post-transacción para construir reputación.

### Flujo
```
Transacción completada (status = RELEASED)
        ↓
Ambas partes reciben notificación: "Deja tu reseña"
        ↓
Cliente evalúa al técnico:
├── Rating 1-5 estrellas
├── Comentario opcional
└── [ENVIAR]

        ↓
Técnico evalúa al cliente:
├── Rating 1-5 estrellas
├── Comentario opcional
└── [ENVIAR]

        ↓
Ambas reseñas son públicas (anónimas si el cliente quiere)
        ↓
Promedio de rating se actualiza en perfil
```

### Endpoints Backend
```
POST /api/v1/reviews
  body: { transactionId, rating, comment }
  Auth: CLIENT o FREELANCER
  Crea reseña verificada

GET /api/v1/reviews/:userId
  Retorna reseñas del usuario (públicas)

GET /api/v1/reviews/:userId/stats
  Retorna: promedio rating, cantidad, distribución
```

### Modelos BD
```
Review {
  id: UUID
  transactionId: UUID
  reviewerId: UUID
  revieweeId: UUID
  rating: Int (1-5)
  comment: String?
  isVerifiedTransaction: Boolean = true
  createdAt: DateTime
}
```

### Cálculo de Reputación
```javascript
reputationScore = (
  (sumOfRatings / totalReviews) * 0.7 +  // 70% calificación
  (totalJobsCompleted / 100) * 0.2 +     // 20% volumen (máx 100 trabajos)
  (completionRate) * 0.1                 // 10% tasa de finalización
) * 5  // Escala a 5 estrellas

Mínimo: 0, Máximo: 5
```

---

## TABLA COMPARATIVA DE MÓDULOS

| Módulo | Activa | Estado | Dependencias | Duración Est. |
|--------|--------|--------|--------------|---------------|
| KYC | Automático | Crítico | AWS Rekognition | 1-2 semanas |
| Marketplace Inverso | Por cliente | Crítico | PostGIS, Socket.io | 2-3 semanas |
| Escaparate | Cualquiera | Importante | Geolocalización | 1 semana |
| B2B | Corporativo | Complementario | Chat, Notificaciones | 1 semana |
| Créditos | Técnico cotiza | Crítico | Stripe, BD | 1 semana |
| Transaccionalidad | Cliente acepta | Crítico | Stripe, Escrow | 2 semanas |
| Chat | Después aceptación | Crítico | Socket.io | 1 semana |
| Reviews | Post-transacción | Importante | BD | 3 días |

---

