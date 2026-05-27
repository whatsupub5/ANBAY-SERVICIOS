# 🔌 API REST - ESPECIFICACIÓN TÉCNICA

## Base URL
```
Development: http://localhost:3000/api/v1
Production: https://api.servicios.com/api/v1
```

## Convenciones
- **Autenticación:** Bearer Token (JWT) en header `Authorization`
- **Formato:** JSON (Content-Type: application/json)
- **Versionado:** /api/v1
- **Timestamps:** ISO 8601 (UTC)
- **Errores:** Formato estándar con code y message
- **Paginación:** limit, offset en query params

---

## 1. AUTENTICACIÓN

### POST /auth/register
Crear nueva cuenta

**Request**
```json
{
  "email": "usuario@example.com",
  "phone": "+573001234567",
  "password": "SecurePassword123",
  "firstName": "Juan",
  "lastName": "Pérez",
  "role": "CLIENT"  // CLIENT | FREELANCER | CORPORATE
}
```

**Response** (201)
```json
{
  "id": "usr_abc123",
  "email": "usuario@example.com",
  "firstName": "Juan",
  "role": "CLIENT",
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Errores**
- 400: Email ya existe
- 400: Teléfono inválido
- 400: Contraseña débil

---

### POST /auth/login
Iniciar sesión

**Request**
```json
{
  "email": "usuario@example.com",
  "password": "SecurePassword123"
}
```

**Response** (200)
```json
{
  "id": "usr_abc123",
  "email": "usuario@example.com",
  "role": "FREELANCER",
  "kycStatus": "VERIFIED",
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 86400
}
```

---

### POST /auth/refresh
Renovar token (access token expirado)

**Request**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response** (200)
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 86400
}
```

---

### POST /auth/logout
Cerrar sesión

**Response** (200)
```json
{
  "message": "Sesión cerrada exitosamente"
}
```

---

## 2. USUARIOS

### GET /users/me
Obtener perfil del usuario logueado

**Headers**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Response** (200)
```json
{
  "id": "usr_abc123",
  "email": "usuario@example.com",
  "phone": "+573001234567",
  "firstName": "Juan",
  "lastName": "Pérez",
  "role": "FREELANCER",
  "profilePhotoUrl": "https://s3.amazonaws.com/...",
  "latitude": 12.1835,
  "longitude": -71.2500,
  "kycStatus": "VERIFIED",
  "kycVerifiedAt": "2026-05-20T10:30:00Z",
  "creditBalance": 45,
  "reputationScore": 4.7,
  "totalJobsCompleted": 23,
  "freelancerProfile": {
    "skills": ["Plomería", "Electricidad"],
    "hourlyRate": 50000,
    "availabilityStatus": "AVAILABLE",
    "serviceRadiusKm": 10,
    "responseTimeMinutes": 12,
    "totalJobsCompleted": 23,
    "averageRating": 4.7
  },
  "createdAt": "2025-01-15T08:20:00Z"
}
```

---

### PATCH /users/me
Actualizar perfil

**Request**
```json
{
  "firstName": "Juan Carlos",
  "bio": "Profesional en reparación de electrodomésticos",
  "profilePhotoUrl": "https://s3.amazonaws.com/new-photo.jpg",
  "latitude": 12.19,
  "longitude": -71.25
}
```

**Response** (200)
```json
{
  "id": "usr_abc123",
  "firstName": "Juan Carlos",
  "bio": "Profesional en reparación de electrodomésticos",
  ...
}
```

---

### GET /users/:userId
Obtener perfil público de otro usuario

**Response** (200)
```json
{
  "id": "usr_abc123",
  "firstName": "Juan",
  "lastName": "Pérez",
  "profilePhotoUrl": "https://s3.amazonaws.com/...",
  "role": "FREELANCER",
  "reputationScore": 4.7,
  "totalJobsCompleted": 23,
  "freelancerProfile": {
    "skills": ["Plomería", "Electricidad"],
    "serviceRadiusKm": 10,
    "availabilityStatus": "AVAILABLE"
  }
}
```

---

## 3. KYC VERIFICATION

### POST /kyc/start
Iniciar proceso de verificación

**Response** (200)
```json
{
  "sessionId": "kyc_sess_xyz",
  "userId": "usr_abc123",
  "status": "PENDING",
  "nextStep": "DOCUMENT_CAPTURE"
}
```

---

### POST /kyc/upload-document
Cargar documento de identidad

**Request** (multipart/form-data)
```
documentType: "CEDULA"
frontImage: <binary>
backImage: <binary>
```

**Response** (200)
```json
{
  "documentType": "CEDULA",
  "extractedData": {
    "documentNumber": "1234567890",
    "firstName": "Juan",
    "lastName": "Pérez",
    "dateOfBirth": "1990-05-15",
    "expiryDate": "2030-12-31"
  },
  "ocrConfidence": 0.97,
  "nextStep": "SELFIE_CAPTURE"
}
```

---

### POST /kyc/upload-selfie
Cargar selfie para Liveness Detection

**Request** (multipart/form-data)
```
selfieImage: <binary>
```

**Response** (200)
```json
{
  "livenessScore": 0.994,
  "faceDetected": true,
  "isLive": true,
  "nextStep": "BIOMETRIC_MATCH"
}
```

---

### POST /kyc/verify-match
Verificar coincidencia biométrica

**Response** (200)
```json
{
  "biometricMatchPercentage": 92.5,
  "isVerified": true,
  "status": "VERIFIED",
  "message": "¡Verificación completada exitosamente!"
}
```

---

### GET /kyc/status
Obtener estado de verificación

**Response** (200)
```json
{
  "userId": "usr_abc123",
  "status": "VERIFIED",
  "verifiedAt": "2026-05-20T10:30:00Z",
  "documentType": "CEDULA",
  "documentNumber": "1234567890",
  "livenessScore": 0.994,
  "biometricMatchPercentage": 92.5
}
```

---

## 4. SERVICE TICKETS (Marketplace Inverso)

### POST /tickets
Crear nuevo ticket de servicio

**Request**
```json
{
  "title": "Reparación de nevera",
  "description": "Mi nevera dejó de funcionar hace 2 días",
  "category": "Reparación de electrodomésticos",
  "latitude": 12.1835,
  "longitude": -71.2500,
  "locationAddress": "Calle 5 #123, Cúcuta",
  "budgetMin": 50000,
  "budgetMax": 150000,
  "urgencyLevel": "HIGH",
  "preferredDate": "2026-05-26T14:00:00Z",
  "videoUrl": "https://s3.amazonaws.com/video.mp4"
}
```

**Response** (201)
```json
{
  "id": "tkt_xyz789",
  "clientId": "usr_abc123",
  "title": "Reparación de nevera",
  "status": "OPEN",
  "quotationCount": 0,
  "quotationLimit": 5,
  "createdAt": "2026-05-25T15:30:00Z"
}
```

**Webhook emitido a técnicos** (Socket.io)
```json
{
  "event": "new_ticket",
  "ticketId": "tkt_xyz789",
  "title": "Reparación de nevera",
  "category": "Reparación de electrodomésticos",
  "distance": 2.3,
  "budgetMin": 50000,
  "budgetMax": 150000,
  "urgencyLevel": "HIGH"
}
```

---

### GET /tickets/:id
Obtener detalles del ticket

**Response** (200)
```json
{
  "id": "tkt_xyz789",
  "clientId": "usr_abc123",
  "client": {
    "id": "usr_abc123",
    "firstName": "Juan",
    "profilePhotoUrl": "https://..."
  },
  "title": "Reparación de nevera",
  "description": "Mi nevera dejó de funcionar hace 2 días",
  "category": "Reparación de electrodomésticos",
  "latitude": 12.1835,
  "longitude": -71.2500,
  "locationAddress": "Calle 5 #123, Cúcuta",
  "budgetMin": 50000,
  "budgetMax": 150000,
  "urgencyLevel": "HIGH",
  "videoUrl": "https://s3.amazonaws.com/video.mp4",
  "status": "OPEN",
  "quotationCount": 3,
  "quotationLimit": 5,
  "quotations": [
    {
      "id": "quot_123",
      "freelancer": {
        "id": "usr_def456",
        "firstName": "Carlos",
        "profilePhotoUrl": "https://...",
        "reputationScore": 4.8
      },
      "proposedPrice": 100000,
      "estimatedDurationHours": 2,
      "status": "SENT",
      "createdAt": "2026-05-25T15:45:00Z",
      "expiresAt": "2026-05-26T15:45:00Z"
    },
    // ... más cotizaciones
  ],
  "createdAt": "2026-05-25T15:30:00Z"
}
```

---

### GET /tickets
Listar tickets (con filtros)

**Query Parameters**
```
?status=OPEN&category=Plomería&limit=20&offset=0
?lat=12.1835&lng=-71.2500&radius=10
```

**Response** (200)
```json
{
  "data": [
    {
      "id": "tkt_xyz789",
      "title": "Reparación de nevera",
      "category": "Reparación de electrodomésticos",
      "budgetMin": 50000,
      "budgetMax": 150000,
      "distance": 2.3,
      "quotationCount": 3,
      "quotationLimit": 5,
      "status": "OPEN",
      "createdAt": "2026-05-25T15:30:00Z"
    }
    // ...
  ],
  "total": 47,
  "limit": 20,
  "offset": 0
}
```

---

### PATCH /tickets/:id
Actualizar ticket

**Request**
```json
{
  "status": "IN_PROGRESS"  // o COMPLETED, CANCELLED
}
```

**Response** (200)
```json
{
  "id": "tkt_xyz789",
  "status": "IN_PROGRESS",
  "updatedAt": "2026-05-25T16:00:00Z"
}
```

---

## 5. QUOTATIONS

### POST /quotations
Crear cotización (técnico)

**Request**
```json
{
  "ticketId": "tkt_xyz789",
  "proposedPrice": 100000,
  "estimatedDurationHours": 2,
  "description": "Puedo revisar y reparar hoy mismo"
}
```

**Response** (201)
```json
{
  "id": "quot_123",
  "ticketId": "tkt_xyz789",
  "freelancerId": "usr_def456",
  "proposedPrice": 100000,
  "estimatedDurationHours": 2,
  "description": "Puedo revisar y reparar hoy mismo",
  "status": "SENT",
  "createdAt": "2026-05-25T15:45:00Z",
  "expiresAt": "2026-05-26T15:45:00Z"
}
```

**Validaciones**
- ✅ Ticket debe estar en OPEN
- ✅ Técnico debe tener KYC_STATUS = VERIFIED
- ✅ Técnico no puede cotizar 2 veces el mismo ticket
- ✅ Ticket no debe exceder quotationLimit
- ✅ Descuenta 1 crédito

---

### GET /quotations/:id
Obtener detalles de cotización

**Response** (200)
```json
{
  "id": "quot_123",
  "ticketId": "tkt_xyz789",
  "freelancer": {
    "id": "usr_def456",
    "firstName": "Carlos",
    "lastName": "García",
    "profilePhotoUrl": "https://...",
    "reputationScore": 4.8,
    "totalJobsCompleted": 23
  },
  "proposedPrice": 100000,
  "estimatedDurationHours": 2,
  "description": "Puedo revisar y reparar hoy mismo",
  "status": "SENT",
  "createdAt": "2026-05-25T15:45:00Z",
  "expiresAt": "2026-05-26T15:45:00Z"
}
```

---

### PATCH /quotations/:id
Aceptar o rechazar cotización (cliente)

**Request**
```json
{
  "status": "ACCEPTED"  // o REJECTED
}
```

**Response** (200)
```json
{
  "id": "quot_123",
  "status": "ACCEPTED",
  "acceptedAt": "2026-05-25T16:00:00Z",
  "transaction": {
    "id": "txn_abc123",
    "status": "ESCROW",
    "amount": 100000
  }
}
```

---

## 6. TRANSACTIONS (Escrow)

### POST /transactions/accept-quotation
Aceptar cotización y crear transacción en escrow

**Request**
```json
{
  "quotationId": "quot_123",
  "paymentMethod": "CREDIT_CARD"
}
```

**Response** (201)
```json
{
  "id": "txn_abc123",
  "ticketId": "tkt_xyz789",
  "quotationId": "quot_123",
  "clientId": "usr_abc123",
  "freelancerId": "usr_def456",
  "amount": 100000,
  "platformFeePercentage": 0.15,
  "freelancerAmount": 85000,
  "status": "ESCROW",
  "stripePaymentIntentId": "pi_1234567890",
  "createdAt": "2026-05-25T16:00:00Z",
  "clientSecret": "pi_1234567890_secret_xyz"  // Para Stripe client-side confirm
}
```

---

### GET /transactions/:id
Obtener detalles de transacción

**Response** (200)
```json
{
  "id": "txn_abc123",
  "ticketId": "tkt_xyz789",
  "quotationId": "quot_123",
  "amount": 100000,
  "status": "ESCROW",
  "platformFee": 15000,
  "freelancerAmount": 85000,
  "createdAt": "2026-05-25T16:00:00Z",
  "releasedAt": null
}
```

---

### POST /transactions/:id/confirm-completion
Cliente confirma entrega y libera pago

**Response** (200)
```json
{
  "id": "txn_abc123",
  "status": "RELEASED",
  "releasedAt": "2026-05-25T18:30:00Z",
  "message": "Pago liberado al técnico exitosamente"
}
```

---

### POST /transactions/:id/dispute
Abrir disputa (cliente)

**Request**
```json
{
  "reason": "El servicio no fue realizado como se acordó"
}
```

**Response** (200)
```json
{
  "id": "txn_abc123",
  "status": "DISPUTED",
  "disputeReason": "El servicio no fue realizado como se acordó",
  "message": "Disputa abierta. Nuestro equipo investigará."
}
```

---

## 7. CHAT

### POST /chat/:ticketId/messages
Enviar mensaje

**Request**
```json
{
  "content": "¿A qué hora puedes venir?",
  "attachmentUrl": "https://s3.amazonaws.com/photo.jpg"
}
```

**Response** (201)
```json
{
  "id": "msg_123",
  "ticketId": "tkt_xyz789",
  "senderId": "usr_abc123",
  "senderName": "Juan Pérez",
  "content": "¿A qué hora puedes venir?",
  "attachmentUrl": "https://s3.amazonaws.com/photo.jpg",
  "isRead": false,
  "createdAt": "2026-05-25T16:30:00Z"
}
```

**WebSocket emitido a receptor**
```json
{
  "event": "new_message",
  "ticketId": "tkt_xyz789",
  "senderId": "usr_abc123",
  "senderName": "Juan Pérez",
  "content": "¿A qué hora puedes venir?",
  "createdAt": "2026-05-25T16:30:00Z"
}
```

---

### GET /chat/:ticketId/messages
Obtener histórico de chat

**Query**
```
?limit=50&offset=0
```

**Response** (200)
```json
{
  "data": [
    {
      "id": "msg_123",
      "senderId": "usr_abc123",
      "senderName": "Juan Pérez",
      "content": "¿A qué hora puedes venir?",
      "isRead": true,
      "readAt": "2026-05-25T16:35:00Z",
      "createdAt": "2026-05-25T16:30:00Z"
    },
    {
      "id": "msg_124",
      "senderId": "usr_def456",
      "senderName": "Carlos García",
      "content": "Puedo ir a las 3:00 PM",
      "isRead": true,
      "createdAt": "2026-05-25T16:32:00Z"
    }
  ],
  "total": 12,
  "limit": 50,
  "offset": 0
}
```

---

### GET /chat/conversations
Listar chats activos

**Response** (200)
```json
{
  "data": [
    {
      "ticketId": "tkt_xyz789",
      "otherUserId": "usr_def456",
      "otherUserName": "Carlos García",
      "otherUserPhoto": "https://...",
      "lastMessage": "Puedo ir a las 3:00 PM",
      "lastMessageTime": "2026-05-25T16:32:00Z",
      "unreadCount": 0
    },
    {
      "ticketId": "tkt_xyz790",
      "otherUserId": "usr_ghi789",
      "otherUserName": "María López",
      "otherUserPhoto": "https://...",
      "lastMessage": "¿Tienes disponibilidad mañana?",
      "lastMessageTime": "2026-05-25T14:15:00Z",
      "unreadCount": 2
    }
  ]
}
```

---

## 8. REVIEWS

### POST /reviews
Dejar reseña (post-transacción)

**Request**
```json
{
  "transactionId": "txn_abc123",
  "rating": 5,
  "comment": "Excelente trabajo, muy profesional y puntual"
}
```

**Response** (201)
```json
{
  "id": "rev_123",
  "transactionId": "txn_abc123",
  "reviewerId": "usr_abc123",
  "revieweeId": "usr_def456",
  "rating": 5,
  "comment": "Excelente trabajo, muy profesional y puntual",
  "createdAt": "2026-05-26T10:00:00Z"
}
```

---

### GET /reviews/:userId
Obtener reseñas de un usuario

**Response** (200)
```json
{
  "data": [
    {
      "id": "rev_123",
      "reviewerId": "usr_abc123",
      "reviewerName": "Juan Pérez",
      "rating": 5,
      "comment": "Excelente trabajo, muy profesional y puntual",
      "createdAt": "2026-05-26T10:00:00Z"
    },
    {
      "id": "rev_124",
      "reviewerId": "usr_jkl012",
      "reviewerName": "María López",
      "rating": 4,
      "comment": "Buen servicio, llegó un poco tarde",
      "createdAt": "2026-05-20T15:30:00Z"
    }
  ],
  "stats": {
    "averageRating": 4.5,
    "totalReviews": 25,
    "distribution": {
      "5": 18,
      "4": 5,
      "3": 2,
      "2": 0,
      "1": 0
    }
  }
}
```

---

## 9. CREDITS

### GET /credits/balance
Obtener saldo de créditos

**Response** (200)
```json
{
  "userId": "usr_def456",
  "balance": 45,
  "lastUpdated": "2026-05-25T18:30:00Z"
}
```

---

### GET /credits/packages
Obtener paquetes de créditos disponibles

**Response** (200)
```json
{
  "packages": [
    {
      "id": "pkg_5",
      "credits": 5,
      "priceUSD": 5,
      "priceCOP": 20000,
      "discount": 0
    },
    {
      "id": "pkg_25",
      "credits": 25,
      "priceUSD": 20,
      "priceCOP": 80000,
      "discount": 0.20
    },
    {
      "id": "pkg_100",
      "credits": 100,
      "priceUSD": 70,
      "priceCOP": 280000,
      "discount": 0.30
    }
  ]
}
```

---

### POST /credits/purchase
Comprar créditos

**Request**
```json
{
  "packageId": "pkg_25"
}
```

**Response** (201)
```json
{
  "id": "crt_txn_123",
  "packageId": "pkg_25",
  "credits": 25,
  "priceUSD": 20,
  "stripeSessionUrl": "https://checkout.stripe.com/pay/cs_test_...",
  "sessionId": "cs_test_..."
}
```

---

### GET /credits/history
Obtener histórico de transacciones de créditos

**Response** (200)
```json
{
  "data": [
    {
      "id": "crt_txn_123",
      "type": "PURCHASE",
      "amount": 25,
      "description": "Compra de paquete 25 créditos",
      "balanceBefore": 20,
      "balanceAfter": 45,
      "createdAt": "2026-05-25T18:30:00Z"
    },
    {
      "id": "crt_txn_122",
      "type": "SPEND",
      "amount": -1,
      "description": "Cotización en ticket tkt_xyz789",
      "balanceBefore": 21,
      "balanceAfter": 20,
      "relatedQuotationId": "quot_123",
      "createdAt": "2026-05-25T16:45:00Z"
    },
    {
      "id": "crt_txn_121",
      "type": "REFUND",
      "amount": 1,
      "description": "Devolución por cotización expirada",
      "balanceBefore": 20,
      "balanceAfter": 21,
      "createdAt": "2026-05-24T15:45:00Z"
    }
  ],
  "total": 3
}
```

---

## 10. FREELANCERS

### GET /freelancers
Listar freelancers (búsqueda)

**Query**
```
?lat=12.1835&lng=-71.2500&radius=10&skill=Plomería&rating=4
?limit=20&offset=0
```

**Response** (200)
```json
{
  "data": [
    {
      "id": "usr_def456",
      "firstName": "Carlos",
      "lastName": "García",
      "profilePhotoUrl": "https://...",
      "reputationScore": 4.8,
      "totalJobsCompleted": 23,
      "distance": 2.3,
      "skills": ["Plomería", "Electricidad"],
      "availabilityStatus": "AVAILABLE",
      "hourlyRate": 50000,
      "serviceRadiusKm": 10
    },
    // ...
  ],
  "total": 47,
  "limit": 20,
  "offset": 0
}
```

---

### GET /freelancers/:id
Obtener perfil completo del freelancer

**Response** (200)
```json
{
  "id": "usr_def456",
  "firstName": "Carlos",
  "lastName": "García",
  "bio": "Profesional con 5 años de experiencia en reparaciones",
  "profilePhotoUrl": "https://...",
  "reputationScore": 4.8,
  "totalJobsCompleted": 23,
  "skills": ["Plomería", "Electricidad"],
  "certifications": ["Técnico Certificado SENA"],
  "hourlyRate": 50000,
  "serviceRadiusKm": 10,
  "availabilityStatus": "AVAILABLE",
  "responseTimeMinutes": 12,
  "portfolioVideos": [
    "https://s3.amazonaws.com/work1.mp4",
    "https://s3.amazonaws.com/work2.mp4"
  ],
  "reviews": [
    {
      "rating": 5,
      "comment": "Excelente profesional",
      "createdAt": "2026-05-20T15:30:00Z"
    }
  ]
}
```

---

### PATCH /freelancers/me
Actualizar perfil de freelancer

**Request**
```json
{
  "skills": ["Plomería", "Electricidad", "Gas"],
  "hourlyRate": 55000,
  "availabilityStatus": "AVAILABLE",
  "serviceRadiusKm": 15,
  "bio": "Técnico experto en electrodomésticos"
}
```

**Response** (200)
```json
{
  "id": "usr_def456",
  "skills": ["Plomería", "Electricidad", "Gas"],
  "hourlyRate": 55000,
  "availabilityStatus": "AVAILABLE",
  "serviceRadiusKm": 15,
  "updatedAt": "2026-05-25T18:30:00Z"
}
```

---

## ERROR RESPONSES

### Standard Error Format
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "El campo email es requerido",
    "details": {
      "field": "email",
      "reason": "required"
    }
  },
  "timestamp": "2026-05-25T18:30:00Z",
  "path": "/api/v1/auth/register"
}
```

### Common Error Codes
| Code | HTTP | Descripción |
|------|------|-------------|
| VALIDATION_ERROR | 400 | Datos inválidos |
| UNAUTHORIZED | 401 | Token expirado o inválido |
| FORBIDDEN | 403 | Permisos insuficientes |
| NOT_FOUND | 404 | Recurso no encontrado |
| CONFLICT | 409 | Email/teléfono ya existe |
| QUOTA_EXCEEDED | 429 | Límite de cotizaciones alcanzado |
| INTERNAL_SERVER_ERROR | 500 | Error interno del servidor |
| EXTERNAL_SERVICE_ERROR | 503 | Error en servicio externo (AWS, Stripe) |

---

## RATE LIMITING

**Límites por endpoint**
- POST /auth/login: 5 requests/minuto
- POST /quotations: 10 requests/minuto (usuario)
- GET /tickets: 30 requests/minuto
- POST /chat: Sin límite (Socket.io)

**Headers de respuesta**
```
X-RateLimit-Limit: 30
X-RateLimit-Remaining: 25
X-RateLimit-Reset: 1653540600
```

---

## DOCUMENTACIÓN INTERACTIVA

Para probar endpoints en desarrollo:
```
Swagger UI: http://localhost:3000/api/docs
Postman Collection: ./docs/postman-collection.json
```

---

