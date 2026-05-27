# 🚀 PRD MAESTRO FINAL - PLATAFORMA DE SERVICIOS Y EMPLEO
## Eje Binacional: Cúcuta (Colombia) ↔ Táchira (Venezuela)

**Versión:** 3.0 - CONSOLIDADA CON PILARES OPERATIVOS CRÍTICOS  
**Fase Actual:** Listo para Ingeniería (Go)  
**Mercado Objetivo:** Colombia → Venezuela (Fase 1 → Fase 2)  
**Fecha:** Mayo 2026

---

# TABLA DE CONTENIDOS

1. [VISIÓN Y DIFERENCIADORES](#visión)
2. [ARQUITECTURA TÉCNICA](#arquitectura-técnica)
3. [ESTÁNDAR VISUAL Y UI/UX](#estándar-visual)
4. [ARQUITECTURA DE USUARIOS](#arquitectura-usuarios)
5. [PILAR 1: ARQUITECTURA MULTIMONEDA](#pilar-1-multimoneda)
6. [PILAR 2: SISTEMA ESCROW CON QR](#pilar-2-escrow-qr)
7. [PILAR 3: POLÍTICA DE GHOSTING](#pilar-3-ghosting)
8. [PILAR 4: ALGORITMO DE POSICIONAMIENTO](#pilar-4-posicionamiento)
9. [MÓDULOS FUNCIONALES CORE](#módulos-core)
10. [BASE DE DATOS COMPLETA](#base-datos)
11. [API REST ENDPOINTS](#api-endpoints)
12. [SEGURIDAD Y KYC](#seguridad-kyc)
13. [CRONOGRAMA Y ROADMAP](#cronograma)

---

# 1. VISIÓN Y DIFERENCIADORES {#visión}

## 1.1 Propósito

Crear un **marketplace inverso geolocalizado** que digitaliza la demanda de servicios inmediatos en el corredor fronterizo Cúcuta-Táchira, conectando clientes con profesionales verificados en un radio de 5-10 km, con **máxima seguridad transaccional (KYC + Escrow + QR)** y **economía multimoneda nativa** (COP/VES ↔ USD estable interno).

## 1.2 Diferenciadores Competitivos

| Pilar | Nuestra Solución |
|------|------------------|
| **Marketplace** | Inverso: cliente publica → técnicos compiten (máx 5) |
| **Geo** | Precisión exacta (PostGIS), radio 5-10 km real |
| **Seguridad** | KYC completo (OCR + Liveness + Biometría) previa transacción |
| **Pagos** | Escrow + Liberación por Código QR criptográfico (Última Milla) |
| **Moneda** | Multimoneda nativa (COP/VES local, USD como anclaje interno) |
| **Ghosting** | Protección: reembolso automático de créditos si cliente abandona |
| **Búsqueda** | Posicionamiento algorítmico (distancia + KYC + respuesta + rating) |
| **Chat** | Integrado, agendar < 24h, sin SMS externo |

---

# 2. ARQUITECTURA TÉCNICA {#arquitectura-técnica}

## 2.1 Stack Obligatorio

```
Frontend:       React Native (Expo) + TypeScript
Backend:        Node.js (NestJS) + TypeScript
BD:             PostgreSQL 15+ + PostGIS 3.3+
Tiempo Real:    Socket.io (WebSockets)
Pagos:          Stripe (escrow, liberación por webhook)
Identidad:      AWS Rekognition (KYC: OCR, Liveness, Biometría)
Almacenamiento: AWS S3 (videos, documentos temporales)
Tasas Cambio:   API externa (CoinGecko o similiar para USD/COP/VES)
Infraestructura: AWS (EC2, RDS, S3, CloudFront)
```

## 2.2 Diagrama de Capas

```
┌─────────────────────────────────────────────┐
│         MOBILE (React Native + Expo)        │
│         iOS & Android (TypeScript)          │
│                                             │
│  ├─ Geolocalización (GPS)                   │
│  ├─ Cámara (KYC + QR Scanner)               │
│  ├─ Notificaciones Push                     │
│  └─ Escáner QR (Stripe intent release)     │
└────────────────────┬────────────────────────┘
                     │
        ┌────────────┴────────────┐
        ↓                         ↓
   ┌─────────────┐       ┌──────────────────┐
   │  REST API   │       │ WebSocket Server │
   │ (HTTP/TLS)  │       │   (Socket.io)    │
   └──────┬──────┘       └────────┬─────────┘
          │                       │
          └───────────┬───────────┘
                      ↓
       ┌──────────────────────────────┐
       │  NestJS Backend (TypeScript)  │
       │  ├─ Controllers              │
       │  ├─ Services                 │
       │  ├─ Guards (Auth, KYC)       │
       │  ├─ Middleware               │
       │  └─ Cron Jobs (Ghosting)    │
       └──────────────┬───────────────┘
                      │
    ┌─────────────────┼─────────────────┐
    ↓                 ↓                 ↓
┌────────┐     ┌──────────────┐   ┌──────────┐
│ Prisma │     │  API Externas│   │  Stripe  │
│  ORM   │     │  - CoinGecko │   │  Webhook │
│(BD)    │     │  - AWS       │   │(escrow)  │
└────┬───┘     │  - Google    │   └────┬─────┘
     │         │  Maps        │        │
     └─────────┴──────┬───────┴────────┘
                      ↓
       ┌──────────────────────────────┐
       │  PostgreSQL + PostGIS        │
       │  ├─ Users (3 roles)          │
       │  ├─ KYC Verification         │
       │  ├─ Service Tickets          │
       │  ├─ Quotations               │
       │  ├─ Transactions (Escrow)    │
       │  ├─ Chat Messages            │
       │  ├─ Reviews & Ratings        │
       │  ├─ Credit Transactions      │
       │  ├─ QR Codes (Liberación)   │
       │  └─ Currency Exchange Log    │
       └──────────────────────────────┘
```

---

# 3. ESTÁNDAR VISUAL Y UI/UX {#estándar-visual}

## 3.1 Filosofía de Diseño

**MINIMALISMO ABSOLUTO. CERO RUIDO VISUAL.**

```
Principio:  Less is more. Solo elementos funcionales.
Modo:       Oscuro por defecto (siempre)
Densidad:   Máximo breathing (espaciado generoso)
Tipografía: ÚNICA y EXCLUSIVA: "Inter" (sans-serif)
Paleta:     Monocromática + acentos funcionales
Borders:    Ninguno innecesario (máximo sombras suaves)
```

## 3.2 Paleta de Colores

```
FONDOS:
  ├─ Background Principal:     #171717  (casi negro)
  ├─ Superficies/Tarjetas:    #212121  (gris oscuro)
  ├─ Dividers/Borders:        #323232  (gris más claro)
  └─ Overlay (modal/dialog):  rgba(0, 0, 0, 0.7)

TEXTO:
  ├─ Primario:                #FFFFFF  (blanco puro)
  ├─ Secundario:              #BDBDBD  (gris mínimo)
  └─ Disabled:                #757575  (gris oscuro)

ACENTOS (SOLO PARA CTA):
  ├─ Primario (botones OK):   #00D4FF  (cyan vibrante)
  ├─ Éxito:                   #00E676  (verde)
  ├─ Warning:                 #FFB300  (naranja)
  └─ Error:                   #FF5252  (rojo)
```

## 3.3 Tipografía

```
Font:         Inter (Google Fonts, nada más)
  ├─ H1 (Títulos):            24pt, Bold, #FFFFFF
  ├─ H2 (Subtítulos):         18pt, SemiBold, #FFFFFF
  ├─ Body (Texto general):    14pt, Regular, #FFFFFF
  ├─ Caption (Secundario):    12pt, Regular, #BDBDBD
  └─ Button (CTA):            14pt, Medium, #171717 (sobre cyan)

Line Height: 1.5 (breathing)
Letter Spacing: 0 (Inter ya está optimizado)
```

## 3.4 Componentes Core (Invariables)

```
Buttons:
  ├─ Primary CTA:    Fondo #00D4FF, Texto #171717, 48px altura
  ├─ Secondary:      Fondo #212121, Borde #00D4FF, Texto #00D4FF
  └─ Destructive:    Fondo #FF5252, Texto #FFFFFF

Cards:
  ├─ Background:     #212121
  ├─ Padding:        16px
  ├─ Border Radius:  8px (mínimo)
  ├─ Shadow:         0 2px 8px rgba(0,0,0,0.3)
  └─ Spacing:        16px entre cards

Input Fields:
  ├─ Background:     #323232
  ├─ Border:         1px solid #323232 (cuando inactivo)
  ├─ Border Active:  1px solid #00D4FF
  ├─ Padding:        12px
  ├─ Height:         44px (tocar mobile)
  └─ Radius:         4px

Modals/Dialogs:
  ├─ Background:     #212121
  ├─ Overlay:        rgba(0,0,0,0.7)
  ├─ Radius:         12px
  └─ Spacing:        24px padding

Bottom Sheets:
  ├─ Background:     #212121
  ├─ Handle:         3px × 40px, #424242
  └─ Corner Radius:  16px (top corners only)
```

## 3.5 Iconografía

```
Fuente:       Feather Icons o Heroicons (stroke-based)
Size:         24px (standard), 16px (small), 32px (large)
Stroke:       2px (consistente)
Color:        Heredado del texto (no custom colors)
Fill:         Nunca (stroke only)
```

---

# 4. ARQUITECTURA DE USUARIOS {#arquitectura-usuarios}

## 4.1 Tres Roles (Single Sign-On)

```
1. CLIENT (Usuario Particular)
   ├─ Crea tickets "Necesito un servicio"
   ├─ Selecciona cotizaciones (máx 5)
   ├─ Realiza pagos en escrow
   ├─ Confirma entrega (escanea QR)
   ├─ Deja reseña
   └─ Saldo en créditos (compra de forma opcional)

2. FREELANCER (Profesional/Oficios)
   ├─ Visualiza tickets cercanos (marketplace inverso)
   ├─ Envía cotizaciones (descuenta 1 crédito)
   ├─ Negocia en chat integrado
   ├─ Realiza trabajo presencial
   ├─ Escanea QR para liberar pago
   ├─ Billetera virtual (retiros a banco)
   └─ Compra créditos (paquetes prepagados)

3. CORPORATE (Empresa/Negocio Local)
   ├─ Publica vacantes inmediatas
   ├─ Recibe candidatos en < 24h
   ├─ Chat para agendar entrevistas
   ├─ Acceso a histórico de candidatos
   └─ Dashboard de contrataciones
```

---

# 5. PILAR 1: ARQUITECTURA MULTIMONEDA {#pilar-1-multimoneda}

## 5.1 Anclaje de Valor en Base de Datos

**REGLA DE ORO:** Todos los saldos y precios se guardan internamente en **USD** (o un token estable).

### 5.1.1 Schema de Datos

```sql
-- Tabla de usuarios: saldos SIEMPRE en USD interno
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE,
  phone VARCHAR(20) UNIQUE,
  
  -- CRÍTICO: Saldos en USD (no en COP ni VES)
  credit_balance DECIMAL(10,2) DEFAULT 0,  -- USD
  wallet_balance DECIMAL(10,4) DEFAULT 0,  -- USD
  preferred_currency VARCHAR(3) DEFAULT 'USD',  -- Solo para display
  
  -- Geolocalización
  latitude FLOAT,
  longitude FLOAT,
  country_code VARCHAR(2),  -- 'CO' o 'VE'
  
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

-- Tabla de cotizaciones: precio en USD
CREATE TABLE quotations (
  id UUID PRIMARY KEY,
  ticket_id UUID NOT NULL,
  freelancer_id UUID NOT NULL,
  
  proposed_price DECIMAL(10,4),  -- USD (siempre)
  proposed_price_display VARCHAR(50),  -- "50,000 COP" o "1,200 VES" (para UI)
  
  currency_code VARCHAR(3),  -- La moneda que el freelancer PROPUSO
  exchange_rate_snapshot DECIMAL(10,4),  -- La tasa al momento de cotizar
  
  status ENUM('SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED'),
  created_at TIMESTAMP
);

-- Tabla de transacciones: monto en USD
CREATE TABLE transactions (
  id UUID PRIMARY KEY,
  ticket_id UUID,
  quotation_id UUID,
  
  amount_usd DECIMAL(10,4),  -- Monto en USD (anclaje)
  amount_local_display VARCHAR(50),  -- "50,000 COP" (para receipt)
  
  platform_fee_usd DECIMAL(10,4),  -- 15% en USD
  freelancer_amount_usd DECIMAL(10,4),  -- Lo que cobra el freelancer (en USD)
  
  payment_method VARCHAR(50),  -- CREDIT_CARD, WALLET, BANK
  stripe_payment_intent_id VARCHAR(255),  -- Para escrow
  qr_code_id UUID,  -- Referencia al QR de liberación
  
  status ENUM('ESCROW', 'RELEASED', 'REFUNDED', 'DISPUTED'),
  released_at TIMESTAMP,
  created_at TIMESTAMP
);

-- Tabla de tasas de cambio: log histórico
CREATE TABLE exchange_rate_log (
  id UUID PRIMARY KEY,
  currency_code VARCHAR(3),  -- 'COP' o 'VES'
  rate_to_usd DECIMAL(10,4),  -- Cuánto USD por 1 unidad local
  source VARCHAR(50),  -- 'coingecko', 'fixer', etc
  timestamp TIMESTAMP,
  is_current BOOLEAN DEFAULT FALSE  -- Solo uno por moneda
);
```

### 5.1.2 Flujo Multimoneda

**Escenario: Freelancer en Cúcuta, Colombia**

```
1. Freelancer propone: "Cobro 50,000 COP"
   ↓
2. Backend consulta exchange_rate_log:
   COP → USD = 1 COP = 0.000253 USD (ejemplo)
   ↓
3. Cálculo interno: 50,000 × 0.000253 = 12.65 USD
   ↓
4. Guardar en quotations:
   {
     proposed_price: 12.65,          ← En USD (anclaje)
     proposed_price_display: "50,000 COP",
     currency_code: "COP",
     exchange_rate_snapshot: 0.000253
   }
   ↓
5. Cliente ve en UI: "50,000 COP (12.65 USD)"
   ↓
6. Cliente acepta → Transaction en escrow:
   {
     amount_usd: 12.65,
     platform_fee_usd: 1.90,  (15%)
     freelancer_amount_usd: 10.75
   }
   ↓
7. Pago a Stripe: 12.65 USD
   ↓
8. QR validado → Liberar:
   freelancer_balance += 10.75 USD
   platform_balance += 1.90 USD
```

## 5.2 Oráculo de Tasas de Cambio en Tiempo Real

### 5.2.1 Endpoint: Obtener Tasa Actual

```typescript
// Backend: GET /api/v1/exchange-rates

async function getExchangeRates(currencies: string[]) {
  // Consultar API externa (CoinGecko, Fixer, etc)
  const rates = await fetch('https://api.coingecko.com/api/v3/simple/price', {
    params: {
      ids: 'bitcoin,ethereum',
      vs_currencies: 'usd,cop,ves',
      include_market_cap: true,
      include_last_updated_at: true
    }
  });

  // Guardar en BD como "current"
  await exchangeRateLog.create({
    currency_code: 'COP',
    rate_to_usd: rates.cop_to_usd,
    source: 'coingecko',
    timestamp: new Date(),
    is_current: true
  });

  // Retornar al cliente
  return {
    COP: { to_usd: 0.000253, last_updated: '2026-05-26T15:30:00Z' },
    VES: { to_usd: 0.000031, last_updated: '2026-05-26T15:30:00Z' }
  };
}
```

### 5.2.2 Frontend: Mostrar Conversión en Vivo

```typescript
// Mobile: Pantalla de cotización

const [exchangeRates, setExchangeRates] = useState({});
const [selectedCurrency, setSelectedCurrency] = useState('COP');  // Colombia
const localPrice = 50000;

useEffect(() => {
  // Obtener tasas cada 30 segundos
  const interval = setInterval(async () => {
    const rates = await fetch('/api/v1/exchange-rates');
    setExchangeRates(rates);
  }, 30000);
  
  return () => clearInterval(interval);
}, []);

const usdPrice = (localPrice * exchangeRates[selectedCurrency].to_usd).toFixed(2);

return (
  <View style={styles.quotationCard}>
    <Text style={styles.price}>
      {localPrice.toLocaleString()} {selectedCurrency}
    </Text>
    <Text style={styles.priceUsd}>
      = ${usdPrice} USD
    </Text>
    <Text style={styles.lastUpdated}>
      Tasa actualizada hace 30s
    </Text>
  </View>
);
```

### 5.2.3 Protección contra Volatilidad

```typescript
// Si la tasa cambia > 5% durante la transacción, avisar

const maxRateChange = 0.05;  // 5%

const validateRateStability = (
  quotedRate: number,
  currentRate: number
) => {
  const change = Math.abs(currentRate - quotedRate) / quotedRate;
  
  if (change > maxRateChange) {
    throw new Error(
      `Exchange rate changed ${(change * 100).toFixed(1)}%. ` +
      `Requote needed. Current: ${currentRate}, Quoted: ${quotedRate}`
    );
  }
  
  return true;
};
```

---

# 6. PILAR 2: SISTEMA ESCROW CON QR {#pilar-2-escrow-qr}

## 6.1 Flujo de Liberación por QR Criptográfico

**EL CORAZÓN DE LA SEGURIDAD TRANSACCIONAL**

### 6.1.1 Secuencia Temporal

```
T=0   Cliente y Freelancer acuerdan en chat
      ↓
T+5min Cliente hace click: "Aceptar cotización $12.65"
       └─ Sistema genera QR único y criptográfico
       └─ Pago capturado en Stripe (escrow)
       └─ Estado: transaction.status = ESCROW
       ↓
T+1h   Freelancer se presenta en ubicación del cliente
       Cliente escanea documento de identidad del técnico
       (Validación KYC final de la plataforma)
       ↓
T+2h   Trabajo completado
       Cliente visualmente satisfecho
       Sistema genera pantalla con QR (criptográfico)
       ↓
T+2h+5min Freelancer abre su app → Escanear QR (código único)
          ↓
          [QR válido] → Backend verifica: 
          ✓ QR pertenece a esta transacción
          ✓ Transacción está en ESCROW
          ✓ No ha sido redimido antes
          ↓
          Backend libera pago automáticamente:
          - Stripe: capture payment
          - Freelancer wallet: +10.75 USD
          - Platform revenue: +1.90 USD
          - Transaction status: RELEASED
          ↓
          Notificación al freelancer: "Pago liberado ✅"
```

### 6.1.2 Generación del QR

```typescript
// Backend: Cuando cliente acepta cotización

async function acceptQuotation(quotationId: string, clientId: string) {
  const quotation = await db.quotation.findUnique({ where: { id: quotationId } });
  const transaction = await db.transaction.create({
    data: {
      quotation_id: quotationId,
      amount_usd: quotation.proposed_price,
      status: 'ESCROW',
      stripe_payment_intent_id: null  // Aún no pagado
    }
  });

  // 1. Crear Stripe Payment Intent (sin capture)
  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(transaction.amount_usd * 100),  // Cents
    currency: 'usd',
    metadata: {
      transaction_id: transaction.id,
      type: 'service_escrow'
    },
    capture_method: 'manual'  // CRÍTICO: No capturar aún
  });

  // 2. Generar QR criptográfico
  const qrSecret = crypto.randomBytes(32).toString('hex');
  const qrCode = await db.qrCode.create({
    data: {
      transaction_id: transaction.id,
      secret_hash: crypto.createHash('sha256').update(qrSecret).digest('hex'),
      payload: JSON.stringify({
        transaction_id: transaction.id,
        client_id: clientId,
        freelancer_id: quotation.freelancer_id,
        amount_usd: transaction.amount_usd,
        created_at: new Date().toISOString(),
        valid_until: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)  // 7 días
      }),
      status: 'VALID',
      redeemed_at: null
    }
  });

  // 3. Codificar QR como string (para QR generator)
  const qrContent = `${paymentIntent.id}:${qrSecret}`;

  // 4. Retornar al cliente
  return {
    transaction_id: transaction.id,
    qr_content: qrContent,  // Código visible en pantalla
    qr_image: generateQRImage(qrContent),  // Imagen PNG
    stripe_client_secret: paymentIntent.client_secret  // Para tarjeta
  };
}
```

### 6.1.3 Escaneo del QR por Freelancer

```typescript
// Frontend (mobile): Pantalla de escaneo

const [scannedQR, setScannedQR] = useState('');
const [loading, setLoading] = useState(false);

const handleQRScanned = async (qrContent: string) => {
  setLoading(true);
  
  try {
    // Enviar al backend para validar y liberar
    const response = await fetch('/api/v1/transactions/redeem-qr', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({
        qr_content: qrContent,
        freelancer_id: currentUser.id
      })
    });

    if (response.ok) {
      const result = await response.json();
      
      // Éxito: mostrar confirmación
      Alert.alert(
        '✅ Pago Liberado',
        `Has recibido $${result.amount_usd} USD`,
        [{ text: 'OK' }]
      );
      
      // Navegar a home o wallet
      navigation.navigate('Wallet');
    } else {
      // Error: QR inválido, ya redimido, etc
      const error = await response.json();
      Alert.alert('❌ QR Inválido', error.message);
    }
  } finally {
    setLoading(false);
  }
};

return (
  <CameraView
    onBarCodeScanned={({ data }) => handleQRScanned(data)}
    barCodeTypes={[BarCodeScanner.Constants.BarCodeType.qr]}
  />
);
```

### 6.1.4 Backend: Validación y Liberación

```typescript
// Backend: POST /api/v1/transactions/redeem-qr

async function redeemQR(qrContent: string, freelancerId: string) {
  // 1. Parsear QR
  const [paymentIntentId, qrSecret] = qrContent.split(':');

  // 2. Buscar QR en BD
  const qrRecord = await db.qrCode.findFirst({
    where: {
      payload: {
        contains: paymentIntentId
      }
    },
    include: {
      transaction: {
        include: { quotation: true }
      }
    }
  });

  // 3. Validaciones
  if (!qrRecord) {
    throw new BadRequestException('QR no encontrado');
  }

  // ✓ ¿El QR ya fue redimido?
  if (qrRecord.redeemed_at !== null) {
    throw new BadRequestException('Este QR ya fue usado');
  }

  // ✓ ¿El QR es válido aún?
  const payload = JSON.parse(qrRecord.payload);
  if (new Date() > new Date(payload.valid_until)) {
    throw new BadRequestException('QR expirado (> 7 días)');
  }

  // ✓ ¿El freelancer que escanea es el correcto?
  if (payload.freelancer_id !== freelancerId) {
    throw new ForbiddenException('QR no pertenece a ti');
  }

  // ✓ ¿La transacción está en ESCROW?
  if (qrRecord.transaction.status !== 'ESCROW') {
    throw new BadRequestException('Transacción no está en escrow');
  }

  // ✓ ¿El hash de seguridad coincide?
  const secretHash = crypto.createHash('sha256').update(qrSecret).digest('hex');
  if (secretHash !== qrRecord.secret_hash) {
    throw new UnauthorizedException('QR secret inválido');
  }

  // 4. Liberar pago en Stripe (capture)
  const captured = await stripe.paymentIntents.capture(
    qrRecord.transaction.stripe_payment_intent_id
  );

  if (captured.status !== 'succeeded') {
    throw new InternalServerErrorException('Stripe capture failed');
  }

  // 5. Actualizar BD
  const updatedTransaction = await db.transaction.update({
    where: { id: qrRecord.transaction.id },
    data: {
      status: 'RELEASED',
      released_at: new Date()
    }
  });

  // Marcar QR como redimido
  await db.qrCode.update({
    where: { id: qrRecord.id },
    data: { redeemed_at: new Date(), status: 'REDEEMED' }
  });

  // 6. Transferir a wallet del freelancer
  await db.user.update({
    where: { id: freelancerId },
    data: {
      wallet_balance: {
        increment: payload.freelancer_amount_usd
      }
    }
  });

  // 7. Registrar en historial
  await db.creditTransaction.create({
    data: {
      user_id: freelancerId,
      transaction_type: 'RECEIVED',
      amount: payload.freelancer_amount_usd,
      description: `Pago por servicio ticket ${qrRecord.transaction.ticket_id}`,
      related_transaction_id: qrRecord.transaction.id
    }
  });

  // 8. Notificar
  await sendNotification(freelancerId, {
    title: '✅ Pago Liberado',
    body: `Recibiste $${payload.freelancer_amount_usd} USD`
  });

  return {
    transaction_id: updatedTransaction.id,
    amount_usd: payload.freelancer_amount_usd,
    status: 'RELEASED',
    message: 'Pago transferido a tu billetera'
  };
}
```

---

# 7. PILAR 3: POLÍTICA DE GHOSTING Y REEMBOLSO {#pilar-3-ghosting}

## 7.1 Problema: Protección del Freelancer

**Escenario real:**
1. Freelancer gasta 1 crédito para cotizar
2. Cliente recibe la cotización
3. Cliente desaparece (no abre chat, no responde, abandona app)
4. Freelancer perdió el crédito sin razón

**Solución: Reembolso automático si cliente abandona en 24h**

## 7.2 Regla de Reembolso Automático

### 7.2.1 Schema de Datos

```sql
CREATE TABLE quotations (
  id UUID PRIMARY KEY,
  ticket_id UUID NOT NULL,
  freelancer_id UUID NOT NULL,
  
  -- Tracking de interacción
  status ENUM('SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED'),
  created_at TIMESTAMP,
  
  -- Reembolso automático
  client_first_interaction_at TIMESTAMP,  -- Cuándo cliente abrió el chat
  ghost_refund_eligible BOOLEAN DEFAULT TRUE,  -- ¿Puede ser reembolsado?
  ghost_refund_at TIMESTAMP,  -- Cuándo se ejecutó el reembolso
  
  INDEX idx_created_at (created_at),
  INDEX idx_client_first_interaction (client_first_interaction_at)
);

CREATE TABLE quotation_interactions (
  id UUID PRIMARY KEY,
  quotation_id UUID NOT NULL,
  client_id UUID NOT NULL,
  
  -- Tipo de interacción
  event_type ENUM('VIEWED', 'CHAT_OPENED', 'ACCEPTED', 'REJECTED'),
  timestamp TIMESTAMP,
  
  FOREIGN KEY (quotation_id) REFERENCES quotations(id)
);
```

### 7.2.2 Cron Job: Detectar Ghosting Cada Hora

```typescript
// Backend: Ejecuta cada 1 hora

@Cron('0 * * * *')  // NestJS @Cron
async detectAndRefundGhostedQuotations() {
  const logger = new Logger('GhostingDetector');

  // Encontrar quotations donde:
  // 1. Status = SENT (no aceptada ni rechazada)
  // 2. Creada hace > 24 horas
  // 3. Cliente nunca abrió el chat
  // 4. Aún no tiene reembolso pendiente

  const ghostedQuotations = await db.quotation.findMany({
    where: {
      status: 'SENT',
      created_at: {
        lte: new Date(Date.now() - 24 * 60 * 60 * 1000)  // > 24h atrás
      },
      client_first_interaction_at: null,  // Never opened chat
      ghost_refund_at: null,  // Not refunded yet
      ghost_refund_eligible: true
    },
    include: {
      freelancer: true,
      ticket: true
    }
  });

  logger.log(`Found ${ghostedQuotations.length} ghosted quotations`);

  // Procesar cada uno
  for (const quotation of ghostedQuotations) {
    try {
      // 1. Devolver 1 crédito al freelancer
      await db.user.update({
        where: { id: quotation.freelancer_id },
        data: {
          credit_balance: { increment: 1 }
        }
      });

      // 2. Registrar en historial
      await db.creditTransaction.create({
        data: {
          user_id: quotation.freelancer_id,
          transaction_type: 'REFUND',
          amount: 1,
          description: `Reembolso automático: Cliente no respondió cotización (${quotation.id})`,
          related_quotation_id: quotation.id
        }
      });

      // 3. Marcar como reembolsado
      await db.quotation.update({
        where: { id: quotation.id },
        data: {
          ghost_refund_at: new Date(),
          ghost_refund_eligible: false
        }
      });

      // 4. Notificar al freelancer
      await sendNotification(quotation.freelancer_id, {
        title: '💰 Crédito Devuelto',
        body: `Cliente no respondió. Se devolvió 1 crédito a tu billetera.`
      });

      logger.log(`Refunded quotation ${quotation.id} to freelancer ${quotation.freelancer_id}`);
    } catch (error) {
      logger.error(`Failed to refund quotation ${quotation.id}: ${error.message}`);
      // Continuar con el siguiente, no fallar todo
    }
  }

  logger.log('Ghosting detection completed');
}
```

### 7.2.3 Registrar Interacción del Cliente

```typescript
// Backend: Cuando cliente abre el chat

@Post('/api/v1/chat/:quotationId/open')
async openChat(
  @Param('quotationId') quotationId: string,
  @CurrentUser() clientId: string
) {
  // Registrar que el cliente abrió el chat
  await db.quotationInteractions.create({
    data: {
      quotation_id: quotationId,
      client_id: clientId,
      event_type: 'CHAT_OPENED',
      timestamp: new Date()
    }
  });

  // Actualizar timestamp en quotation
  const quotation = await db.quotation.findUnique({
    where: { id: quotationId }
  });

  if (!quotation.client_first_interaction_at) {
    await db.quotation.update({
      where: { id: quotationId },
      data: {
        client_first_interaction_at: new Date(),
        ghost_refund_eligible: false  // Ya no es elegible para reembolso
      }
    });
  }

  // Retornar chat
  return await this.chatService.getChatHistory(quotationId);
}
```

### 7.2.4 Notificación: Alerta al Cliente si Está Cerca del Límite

```typescript
// Frontend: Notificar al cliente en la pantalla de cotizaciones

const TimeLeftBadge = ({ quotationCreatedAt }) => {
  const [hoursLeft, setHoursLeft] = useState(24);

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Date.now() - quotationCreatedAt;
      const hours = Math.floor((24 * 60 * 60 * 1000 - elapsed) / (60 * 60 * 1000));
      setHoursLeft(Math.max(0, hours));
    }, 1000);

    return () => clearInterval(interval);
  }, [quotationCreatedAt]);

  const isWarning = hoursLeft < 6;

  return (
    <View style={[
      styles.badge,
      isWarning && styles.badgeWarning
    ]}>
      <Text style={styles.badgeText}>
        {hoursLeft > 0
          ? `Responde en ${hoursLeft}h antes de perder oferta`
          : '⏰ Tiempo agotado'}
      </Text>
    </View>
  );
};
```

---

# 8. PILAR 4: ALGORITMO DE POSICIONAMIENTO {#pilar-4-posicionamiento}

## 8.1 El Motor de Búsqueda (Directorio Pasivo)

**Cuando el cliente NO crea un ticket, sino que busca un freelancer activamente.**

### 8.1.1 Fórmula de Ranking

```
SCORE = (w1 × Distancia) + (w2 × KYC) + (w3 × Respuesta) + (w4 × Rating)

Donde:

w1 (Distancia): 30%
  └─ Cálculo: 1 / (1 + distancia_km)
  └─ Más cercano = más score

w2 (KYC/Badge): 25%
  └─ Sin verificación: 0 puntos (nunca aparece si busca con filtro KYC)
  └─ KYC aprobado: +100 puntos (multiplicador 2x)
  └─ CRÍTICO: Sin KYC, está al final siempre

w3 (Tasa de Respuesta): 20%
  └─ Histórico: % de cotizaciones que llevaron a chat en 2h
  └─ Si nunca cotizó: 0.5 (neutral)
  └─ Si responde < 2h el 90%: 1.0 (máximo)

w4 (Rating Promedio): 25%
  └─ Sin reseñas: 2.5 / 5 (neutral)
  └─ 1-5 estrellas: normalizado a 0-1
  └─ Solo reseñas post-transacción verificada

NORMALIZACIÓN FINAL: Score entre 0-100
```

### 8.1.2 Schema de Datos

```sql
CREATE TABLE freelancer_metrics (
  id UUID PRIMARY KEY,
  freelancer_id UUID NOT NULL UNIQUE,
  
  -- Distancia (calculada on-demand, no guardada)
  
  -- KYC Badge
  kyc_verified BOOLEAN DEFAULT FALSE,
  kyc_verified_at TIMESTAMP,
  
  -- Tasa de respuesta
  total_quotations_sent INT DEFAULT 0,
  quotations_with_chat_in_2h INT DEFAULT 0,
  response_rate FLOAT GENERATED ALWAYS AS (
    CASE WHEN total_quotations_sent > 0
      THEN quotations_with_chat_in_2h::FLOAT / total_quotations_sent
      ELSE 0.5
    END
  ),
  
  -- Rating
  total_reviews INT DEFAULT 0,
  average_rating FLOAT DEFAULT 2.5,
  
  -- Timestamp para caché
  last_updated_at TIMESTAMP,
  
  INDEX idx_average_rating (average_rating DESC),
  INDEX idx_response_rate (response_rate DESC),
  INDEX idx_kyc_verified (kyc_verified)
);

-- Desnormalizar search_index para queries rápidas
CREATE TABLE freelancer_search_index (
  id UUID PRIMARY KEY,
  freelancer_id UUID NOT NULL UNIQUE,
  
  -- Campos desnormalizados para búsqueda
  latitude FLOAT,
  longitude FLOAT,
  
  kyc_verified BOOLEAN,
  response_rate FLOAT,
  average_rating FLOAT,
  
  -- Score pre-calculado (sin distancia)
  static_score FLOAT GENERATED ALWAYS AS (
    (CASE WHEN kyc_verified THEN 25 ELSE 0 END) +
    (response_rate * 20) +
    (average_rating / 5.0 * 25)
  ),
  
  INDEX idx_static_score (static_score DESC),
  INDEX idx_location USING GIST (ll_to_earth(latitude, longitude)),
  INDEX idx_kyc (kyc_verified)
);
```

### 8.1.3 Endpoint: Búsqueda de Freelancers

```typescript
// Backend: GET /api/v1/freelancers/search

@Get('search')
async searchFreelancers(
  @Query('lat') lat: number,
  @Query('lng') lng: number,
  @Query('skill') skill: string,
  @Query('radius_km') radiusKm: number = 10,
  @Query('only_kyc') onlyKyc: boolean = false,
  @Query('limit') limit: number = 20,
  @Query('offset') offset: number = 0
) {
  // Búsqueda con PostGIS + scoring
  const freelancers = await db.$queryRaw`
    SELECT 
      u.id,
      u.first_name,
      u.last_name,
      u.profile_photo_url,
      fsi.kyc_verified,
      fsi.response_rate,
      fsi.average_rating,
      
      -- Distancia en km
      ST_Distance(
        ST_Point(${lng}, ${lat})::geography,
        ST_Point(fsi.longitude, fsi.latitude)::geography
      ) / 1000 as distance_km,
      
      -- Scoring: Distancia (30%) + KYC (25%) + Respuesta (20%) + Rating (25%)
      (
        (1.0 / (1.0 + ST_Distance(
          ST_Point(${lng}, ${lat})::geography,
          ST_Point(fsi.longitude, fsi.latitude)::geography
        ) / 1000)) * 30  -- Distancia: 30%
        
        + (CASE WHEN fsi.kyc_verified THEN 25 ELSE 0 END)  -- KYC: 25%
        
        + (fsi.response_rate * 20)  -- Respuesta: 20%
        
        + ((fsi.average_rating / 5.0) * 25)  -- Rating: 25%
      ) as final_score
    
    FROM freelancer_search_index fsi
    JOIN users u ON fsi.freelancer_id = u.id
    JOIN freelancer_profiles fp ON u.id = fp.user_id
    
    WHERE
      -- Filtro geográfico
      ST_DWithin(
        ST_Point(${lng}, ${lat})::geography,
        ST_Point(fsi.longitude, fsi.latitude)::geography,
        ${radiusKm * 1000}  -- Convertir a metros
      )
      
      -- Filtro KYC (obligatorio si requested)
      ${onlyKyc ? 'AND fsi.kyc_verified = true' : ''}
      
      -- Filtro skill
      AND '${skill}' = ANY(fp.skills)
      
      -- Filtro estado disponible
      AND fp.availability_status != 'OFFLINE'
      
      -- Solo verificados
      AND u.kyc_status = 'VERIFIED'
    
    ORDER BY final_score DESC
    LIMIT ${limit}
    OFFSET ${offset}
  `;

  return {
    data: freelancers.map(f => ({
      id: f.id,
      name: f.first_name + ' ' + f.last_name,
      photo: f.profile_photo_url,
      distance_km: Math.round(f.distance_km * 10) / 10,
      kyc_badge: f.kyc_verified,
      response_rate_pct: Math.round(f.response_rate * 100),
      average_rating: (f.average_rating).toFixed(1),
      rank_score: Math.round(f.final_score)
    })),
    total: freelancers.length,
    limit,
    offset
  };
}
```

### 8.1.4 Frontend: Visualización del Ranking

```typescript
// Mobile: Pantalla de búsqueda (Escaparate)

const FreelancerCard = ({ freelancer }) => {
  return (
    <View style={styles.card}>
      {/* Foto */}
      <Image source={{ uri: freelancer.photo }} style={styles.photo} />

      {/* Badge KYC */}
      {freelancer.kyc_badge && (
        <View style={styles.kycBadge}>
          <Text style={styles.badgeText}>✓ Verificado</Text>
        </View>
      )}

      {/* Información */}
      <Text style={styles.name}>{freelancer.name}</Text>
      
      <View style={styles.metrics}>
        <View style={styles.metric}>
          <Icon name="map-pin" size={14} color="#00D4FF" />
          <Text style={styles.metricText}>{freelancer.distance_km} km</Text>
        </View>

        <View style={styles.metric}>
          <Icon name="zap" size={14} color="#00E676" />
          <Text style={styles.metricText}>
            {freelancer.response_rate_pct}% responde
          </Text>
        </View>

        <View style={styles.metric}>
          <Icon name="star" size={14} color="#FFB300" />
          <Text style={styles.metricText}>
            {freelancer.average_rating} ⭐
          </Text>
        </View>
      </View>

      {/* CTA */}
      <TouchableOpacity style={styles.ctaButton}>
        <Text style={styles.ctaText}>Ver perfil</Text>
      </TouchableOpacity>
    </View>
  );
};
```

### 8.1.5 Mantener Métricas Actualizadas

```typescript
// Actualizar metrics cuando hay interacción

// Cuando técnico envía cotización
await updateFreelancerMetrics(freelancerId, 'quotation_sent');

// Cuando cliente abre chat en 2h
await updateFreelancerMetrics(freelancerId, 'chat_opened_fast');

// Cuando se deja reseña
await updateFreelancerMetrics(freelancerId, 'new_review', { rating: 5 });

async function updateFreelancerMetrics(
  freelancerId: string,
  eventType: string,
  data?: any
) {
  const metrics = await db.freelancerMetrics.findUnique({
    where: { freelancer_id: freelancerId }
  });

  let updates = {};

  switch (eventType) {
    case 'quotation_sent':
      updates = {
        total_quotations_sent: { increment: 1 }
      };
      break;

    case 'chat_opened_fast':
      updates = {
        quotations_with_chat_in_2h: { increment: 1 }
      };
      break;

    case 'new_review':
      const avgRating = await calculateAverageRating(freelancerId);
      updates = {
        total_reviews: { increment: 1 },
        average_rating: avgRating
      };
      break;
  }

  await db.freelancerMetrics.update({
    where: { freelancer_id: freelancerId },
    data: {
      ...updates,
      last_updated_at: new Date()
    }
  });
}
```

---

# 9. MÓDULOS FUNCIONALES CORE {#módulos-core}

## 9.1 Marketplace Inverso (El Núcleo)

```
Cliente → Crea Ticket
        → Ubicación GPS
        → Adjunta video (10s)
        → Presupuesto aproximado
        ↓
Sistema → Busca técnicos en radio 5-10 km (PostGIS)
        → Filtra por skill
        → Filtra por KYC verificado
        → Emite WebSocket a cada técnico
        ↓
Técnico → Recibe notificación push
        → Ve ticket con detalles + video
        → Envía cotización (en su moneda local)
        → Descuenta 1 crédito de su billetera
        ↓
Cliente → Ve máx 5 cotizaciones
        → Selecciona mejor oferta
        → Acepta: genera QR + Payment Intent en Stripe (escrow)
        ↓
Chat   → Se activa (Socket.io)
        → Agendan cita en < 24h
        ↓
Trabajo → Técnico se presenta
        → Cliente escanea documento técnico (validación KYC)
        → Trabajo completado
        → Cliente ve QR único
        ↓
QR     → Técnico escanea con su app
        → Backend valida y libera pago desde escrow
        → Dinero a billetera del técnico
```

## 9.2 KYC Integrado (Muro de Seguridad)

```
Registro libre (email + teléfono)
     ↓
Acción transaccional (crear ticket o cotizar)
     ↓
Sistema activa KYC:
  1. OCR documento (Cédula/Pasaporte)
  2. Liveness Detection (selfie en vivo)
  3. Match Biométrico (rostro vs documento, 85% mín)
     ↓
Aprobado: kyc_status = VERIFIED
Rechazado: kyc_status = REJECTED + motivo
```

## 9.3 Chat + Agendar (Integrado)

```
Después de aceptar cotización:
  ├─ Chat bidireccional (Socket.io)
  ├─ Historial persistente
  ├─ Adjuntar fotos/docs
  ├─ Agendar cita (calendario)
  └─ Notificaciones en vivo

Antes de presencia física:
  ├─ Cliente recibe código de confirmación
  └─ Técnico ve datos del cliente (dirección exacta, contacto)
```

## 9.4 Créditos + Billetera

```
Freelancer:
  ├─ Gasta 1 crédito por cotización
  ├─ Compra paquetes prepagados (5, 25, 100 créditos)
  ├─ Recibe dinero en billetera (en USD internamente)
  ├─ Retira a banco (conversión a COP o VES)
  └─ Bonificación: +1 crédito si transacción completada

Cliente:
  ├─ Compra créditos (opcional, para visibility)
  └─ O simplemente paga directo con Stripe
```

---

# 10. BASE DE DATOS COMPLETA {#base-datos}

**Ver archivo: 02-SCHEMA-PRISMA.prisma (ya incluido)**

Adiciones críticas para este PRD:

```sql
-- QR Codes (Liberación de pagos)
CREATE TABLE qr_codes (
  id UUID PRIMARY KEY,
  transaction_id UUID NOT NULL UNIQUE,
  secret_hash VARCHAR(64) NOT NULL,
  payload JSONB NOT NULL,
  status ENUM('VALID', 'REDEEMED', 'EXPIRED') DEFAULT 'VALID',
  redeemed_at TIMESTAMP,
  valid_until TIMESTAMP DEFAULT (now() + interval '7 days'),
  created_at TIMESTAMP DEFAULT now()
);

-- Tasas de cambio (Multimoneda)
CREATE TABLE exchange_rate_log (
  id UUID PRIMARY KEY,
  currency_code VARCHAR(3),
  rate_to_usd DECIMAL(10,6),
  source VARCHAR(50),
  is_current BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT now(),
  UNIQUE(currency_code, is_current)
);

-- Métricas de freelancer (Posicionamiento)
CREATE TABLE freelancer_metrics (
  id UUID PRIMARY KEY,
  freelancer_id UUID NOT NULL UNIQUE,
  kyc_verified BOOLEAN DEFAULT FALSE,
  total_quotations_sent INT DEFAULT 0,
  quotations_with_chat_in_2h INT DEFAULT 0,
  response_rate FLOAT GENERATED ALWAYS AS (
    CASE WHEN total_quotations_sent > 0
      THEN quotations_with_chat_in_2h::FLOAT / total_quotations_sent
      ELSE 0.5
    END
  ),
  total_reviews INT DEFAULT 0,
  average_rating FLOAT DEFAULT 2.5,
  last_updated_at TIMESTAMP
);

-- Interacciones de cotización (Ghosting detection)
CREATE TABLE quotation_interactions (
  id UUID PRIMARY KEY,
  quotation_id UUID NOT NULL,
  client_id UUID NOT NULL,
  event_type ENUM('VIEWED', 'CHAT_OPENED', 'ACCEPTED', 'REJECTED'),
  timestamp TIMESTAMP DEFAULT now()
);
```

---

# 11. API REST ENDPOINTS {#api-endpoints}

**Ver archivo: 05-API-ENDPOINTS.md (ya incluido)**

Nuevos endpoints para pilares:

```
MULTIMONEDA:
  GET  /api/v1/exchange-rates
       Obtener tasas actuales COP/VES to USD

ESCROW:
  POST /api/v1/transactions/accept-quotation
       Cliente acepta → genera QR + Payment Intent
  POST /api/v1/transactions/redeem-qr
       Freelancer escanea QR → libera pago

GHOSTING:
  (Automático vía cron job)

POSICIONAMIENTO:
  GET  /api/v1/freelancers/search
       Búsqueda con ranking algorítmico
```

---

# 12. SEGURIDAD Y KYC {#seguridad-kyc}

### KYC Flujo Completo

```
PASO 1: OCR
  ├─ Escanear documento (ambos lados)
  ├─ AWS Textract extrae: nombre, número, fecha vencimiento
  └─ Guardar foto en S3 (encriptada)

PASO 2: Liveness Detection
  ├─ Selfie en vivo
  ├─ AWS Rekognition: DetectFaces (confianza > 99%)
  └─ Validar que es rostro humano real (no foto)

PASO 3: Biometric Match
  ├─ Comparar selfie vs foto documento
  ├─ AWS Rekognition: CompareFaces
  ├─ Umbral mínimo: 85% coincidencia
  └─ Si falla: reintentar (máx 3 veces)

RESULTADO:
  ├─ VERIFIED: kyc_status = 'VERIFIED', kyc_verified_at = now()
  └─ REJECTED: kyc_status = 'REJECTED', rejection_reason = motivo
```

---

# 13. CRONOGRAMA Y ROADMAP {#cronograma}

**Ver archivo: 06-ROADMAP-IMPLEMENTACION.md (ya incluido)**

### Fases (16 semanas)

```
Fase 0 (1 sem):   Setup
Fase 1 (3 sem):   Auth + KYC
Fase 2 (3 sem):   Marketplace Inverso + PostGIS + Multimoneda
Fase 3 (2 sem):   Chat + Agendar
Fase 4 (3 sem):   Escrow + QR + Stripe
Fase 5 (2 sem):   Créditos + Ghosting + Posicionamiento
Fase 6 (2 sem):   Testing + Optimización + Launch
```

---

# 14. ESTÁNDARES DE IMPLEMENTACIÓN

## 14.1 UI/UX: INVIOLABLE

```css
/* Color Variables */
:root {
  --bg-primary: #171717;
  --bg-surface: #212121;
  --bg-divider: #323232;
  
  --text-primary: #FFFFFF;
  --text-secondary: #BDBDBD;
  
  --accent-primary: #00D4FF;
  --accent-success: #00E676;
  --accent-warning: #FFB300;
  --accent-error: #FF5252;
}

/* Tipografía */
* {
  font-family: 'Inter', sans-serif;
  -webkit-font-smoothing: antialiased;
}

h1 { font-size: 24px; font-weight: bold; }
h2 { font-size: 18px; font-weight: 600; }
body { font-size: 14px; font-weight: 400; }
small { font-size: 12px; font-weight: 400; }

/* Spacing */
--spacing-xs: 4px;
--spacing-sm: 8px;
--spacing-md: 12px;
--spacing-lg: 16px;
--spacing-xl: 24px;
--spacing-xxl: 32px;
```

## 14.2 Código: Production-Ready

```typescript
// Reglas obligatorias:

// 1. TypeScript strict mode
"strict": true,
"noImplicitAny": true,
"strictNullChecks": true

// 2. Transacciones en BD (no queries sueltas)
await db.$transaction(async (tx) => {
  // múltiples operaciones
});

// 3. Error handling explícito
try {
  // operación
} catch (error) {
  logger.error('Context', error);
  throw new SpecificException(message);
}

// 4. Logging estructurado
logger.info('User created', { userId, email, timestamp });

// 5. Validación de input (DTOs)
class CreateTicketDto {
  @IsString() @MinLength(5)
  title: string;
  
  @IsNumber()
  latitude: number;
}
```

---

# RESUMEN EJECUTIVO

| Aspecto | Especificación |
|--------|----------------|
| **Visión** | Marketplace inverso geolocalizado, binacional, KYC integrado |
| **Diferenciador** | Escrow + QR + Multimoneda + Algoritmo de posicionamiento |
| **Stack** | React Native + NestJS + PostgreSQL + PostGIS |
| **UI/UX** | Minimalismo extremo (#171717, Inter, oscuro) |
| **Moneda** | Anclaje USD interno, display local (COP/VES) |
| **Pagos** | Stripe escrow, liberación por QR criptográfico |
| **Ghosting** | Reembolso automático si cliente abandona 24h |
| **Búsqueda** | Ranking: distancia + KYC + respuesta + rating |
| **Timeline** | 16 semanas, 6 fases |
| **Equipo** | 6 personas |
| **Presupuesto** | $127K-187K (dev) + $175/mes (infra) |

---

**STATUS: ✅ PRD MAESTRO COMPLETO - LISTO PARA INGENIERÍA**

**Próximo paso:** Ejecutar docker-compose y empezar Fase 0.

