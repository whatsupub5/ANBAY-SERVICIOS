# 📋 RESUMEN EJECUTIVO - PLATAFORMA DE SERVICIOS Y EMPLEO

## Visión en 30 segundos
Marketplace geolocalizado que conecta clientes con profesionales verificados en un radio de 5-10 km para servicios inmediatos (plomería, electricidad, reparaciones). **Sistema inverso:** cliente publica necesidad → máximo 5 técnicos compiten por cotizar → elegir mejor oferta → transaccionar con escrow seguro.

---

## Diferenciadores Clave

| Aspecto | Competidores | Nosotros |
|--------|---------|----------|
| **Modelo** | Búsqueda de freelancers | Licitación inversa (cliente publica) |
| **Ubicación** | Por ciudad | Geolocalización exacta (5-10 km) |
| **Seguridad** | Básica | KYC completo (OCR + Liveness + Biometría) |
| **Pagos** | Transferencia directa | Escrow seguro (fondos retenidos) |
| **Verificación** | Calificaciones | Reputación + reviews bidireccionales |
| **Comunicación** | Externo (Whatsapp) | Integrada en app + agendar citas |

---

## Stack Tecnológico Elegido

```
Frontend:        React Native (Expo) + TypeScript + NativeWind
Backend:         NestJS + TypeScript + Prisma
Base de Datos:   PostgreSQL 15 + PostGIS 3.3 (geoespacial)
Tiempo Real:     Socket.io (WebSockets)
Pagos:           Stripe
Identidad:       AWS Rekognition (KYC)
Almacenamiento:  AWS S3 + CloudFront
Hosting:         AWS EC2 + RDS
```

**Por qué:**
- PostgreSQL + PostGIS: Leader en queries geoespaciales
- NestJS: Enterprise-grade, escalable, TypeScript nativo
- React Native: Código compartido iOS/Android
- Socket.io: WebSockets confiable y escalable
- AWS: Servicios especializados (Rekognition para KYC)

---

## Arquitectura (2 Minutos)

```
┌─────────────────────────────────────┐
│   MOBILE (React Native + Expo)      │
│   iOS & Android                     │
└────────────────────┬────────────────┘
                     │
        ┌────────────┴────────────┐
        ↓                         ↓
    ┌─────────────┐      ┌──────────────────┐
    │  REST API   │      │ WebSocket Server │
    │ (HTTP/HTTPS)│      │   (Socket.io)    │
    └──────┬──────┘      └────────┬─────────┘
           │                      │
           └──────────┬───────────┘
                      ↓
         ┌────────────────────────┐
         │  NestJS Backend        │
         │  - Controllers         │
         │  - Services            │
         │  - Middleware          │
         └──────────┬─────────────┘
                    │
        ┌───────────┼───────────┐
        ↓           ↓           ↓
    ┌────────┐ ┌────────┐ ┌─────────┐
    │ Prisma │ │ AWS    │ │ Redis   │
    │ ORM    │ │ APIs   │ │ Cache   │
    └────┬───┘ └────┬───┘ └────┬────┘
         │          │          │
         └──────────┼──────────┘
                    ↓
         ┌────────────────────────┐
         │ PostgreSQL + PostGIS   │
         │ - Users                │
         │ - Tickets (Mercado)    │
         │ - Quotations           │
         │ - Transactions (Escrow)│
         │ - Chat                 │
         │ - Reviews              │
         └────────────────────────┘
```

---

## Módulos Implementados

| # | Módulo | Duración | Responsabilidad |
|---|--------|----------|-----------------|
| 1 | **KYC** | Semanas 2-4 | Verificación de identidad (OCR + Liveness + Biometría) |
| 2 | **Marketplace Inverso** | Semanas 5-7 | Cliente publica → Notifica técnicos → Máx 5 cotizaciones |
| 3 | **Chat** | Semanas 8-9 | Comunicación en vivo + agendar citas |
| 4 | **Transaccionalidad** | Semanas 10-12 | Pagos en escrow, liberación tras confirmación |
| 5 | **Créditos** | Semana 13 | Sistema prepago (cotizar cuesta 1 crédito) |
| 6 | **Reviews** | Semana 14 | Reputación bidireccional, rating 1-5 |

---

## Base de Datos - Entidades Clave

```
Users (3 roles: CLIENT, FREELANCER, CORPORATE)
  ↓ KYC Verification (OCR + Liveness + Match Biométrico)
  ↓ FreelancerProfile (skills, rating, disponibilidad)
  ↓
Service Tickets (cliente publica servicio)
  ↓ Quotations (máx 5 técnicos cotizando)
  ↓ Transactions (escrow, liberación en confirmación)
  ↓ Chat Messages (comunicación en vivo)
  ↓ Reviews (rating bidireccional)
  ↓ Credit Transactions (gasto de créditos)
```

---

## Flujos Principales

### 1. Marketplace Inverso (EL NÚCLEO)
```
1. Cliente crea ticket "Reparación de nevera"
2. Adjunta video 10s (contexto visual)
3. Backend identifica ubicación → Busca técnicos en 5-10 km
4. WebSocket emite notificación PUSH instantánea
5. Técnicos reciben: "Nuevo servicio cercano" (+badge)
6. Máximo 5 técnicos pueden cotizar (después se cierra)
7. Cada cotización descuenta 1 crédito al técnico
8. Cliente ve 3-5 ofertas en vivo
9. Elige mejor oferta → Chat + agendar cita
```

### 2. Transaccionalidad
```
1. Cliente acepta cotización
2. Stripe retiene dinero en escrow
3. Técnico se presenta, cliente valida KYC
4. Servicio realizado
5. Cliente confirma: "Completado"
6. Sistema libera automáticamente
7. Técnico recibe pago (15% comisión plataforma)
8. Ambos dejan reseña (opcional)
```

### 3. Economía de Créditos
```
- Crear ticket: GRATIS
- Enviar cotización: -1 crédito (gasto)
- Cotización expirada (24h): +1 crédito (devolución)
- Comprar paquete 25 créditos: $20 USD
- Transacción completada: +1 crédito bonus
```

---

## Cronograma de Entrega

```
Semana 1:   Setup (BD, Auth boilerplate)
Semanas 2-4:   KYC (OCR + Liveness + Biometría)
Semanas 5-7:   Marketplace Inverso (Geo + WebSocket)
Semanas 8-9:   Chat en vivo
Semanas 10-12: Transaccionalidad (Escrow + Stripe)
Semanas 13-14: Créditos + Reviews
Semanas 15-16: Pulido, Testing, Documentación

TOTAL: 16 semanas (4 meses)
```

---

## Seguridad y Cumplimiento

| Aspecto | Implementación |
|--------|--------|
| **Identidad** | OCR (cédula) + Liveness (AWS Rekognition) + Match biométrico (85% mínimo) |
| **Datos** | AES-256 encriptación en S3, GDPR-ready |
| **Pagos** | PCI-DSS compliance, Stripe como procesador |
| **Autenticación** | JWT con refresh tokens, 2FA (futuro) |
| **Fraude** | Rate limiting, detección de patrones, moderation |

---

## Métricas de Éxito (MVP)

| Métrica | Target |
|---------|--------|
| **Tasa KYC aprobación** | > 95% |
| **Latencia notificación** | < 2 segundos |
| **Tasa respuesta cotización** | > 60% |
| **Aceptación transaccional** | > 80% (cotización → pago) |
| **Uptime** | 99.5% |
| **Tasa disputa** | < 2% |
| **Reseña completada** | > 70% |
| **App crashes** | 0 |

---

## Equipo Recomendado

- **1 Tech Lead** (decisiones, mentoría)
- **2-3 Backend Engineers** (NestJS, BD, APIs)
- **1-2 Frontend Engineers** (React Native)
- **1 DevOps/QA** (CI/CD, testing, infra)

**Total:** 5-6 personas, 4 meses → Lanzamiento MVP

---

## Presupuesto

```
Desarrollo (3 meses × 6 devs):    $120,000 - $180,000
Infraestructura setup:             $5,000
Servicios (AWS, Stripe, etc):      $2,000
────────────────────────────────
TOTAL ONE-TIME:                    $127,000 - $187,000

Infraestructura mensual:           $125/mes
Servicios terceros:                $50/mes
────────────────────────────────
TOTAL RECURRING:                   $175/mes ($2,100/año)
```

---

## Diferenciación Post-Launch (Roadmap Futuro)

**Fase 2 (Meses 5-6):**
- [ ] VoIP integrado (llamadas en app)
- [ ] 2FA con SMS
- [ ] Subscripción para freelancers (premium features)

**Fase 3 (Meses 7-9):**
- [ ] Lanzar en Venezuela (same tech stack)
- [ ] Aplicación web (dashboard para corporativos)
- [ ] Analytics y reportes

**Fase 4 (Meses 10-12):**
- [ ] Integración con otros servicios (AirBnB, Uber skills)
- [ ] Marketplace de productos (herramientas)
- [ ] Programa de affiliates

---

## Riesgos Identificados y Mitigación

| Riesgo | Mitigación |
|--------|-----------|
| Delay en APIs terceras (AWS, Stripe) | Usar mocks/sandbox desde inicio |
| Problemas PostGIS performance | Testing geoespacial temprano |
| Desgaste de team | Sprints realistas, slack en cronograma |
| Cambios requerimientos | Reuniones semanales con stakeholders |
| Fraude de usuarios | KYC strict, monitoreo de patrones |

---

## Siguientes Pasos

1. **Esta semana:** Aprobación de arquitectura
2. **Semana 1:** Crear repositorio, asignar equipo
3. **Semana 2:** Kick-off meeting (Fase 1)
4. **Daily:** Standups 15 min
5. **Weekly:** Reviews de progreso

---

## Contactos Clave

- **Tech Lead:** [nombre] → Decisiones técnicas
- **Product Manager:** [nombre] → Scope/features
- **CEO:** [nombre] → Decisiones estratégicas

---

**Documento:** Resumen Ejecutivo v1.0  
**Fecha:** Mayo 2026  
**Estado:** Aprobado ✅

