# 🗓️ ROADMAP DE IMPLEMENTACIÓN - PLATAFORMA DE SERVICIOS

**Duración Total Estimada:** 12-16 semanas (3-4 meses)  
**Equipo Recomendado:** 4-6 developers (1 Lead, 2-3 Backend, 1-2 Frontend, 1 DevOps)  
**Costo Infraestructura Mensual:** ~$500-800 USD

---

## FASES DE DESARROLLO

### FASE 0: SETUP INICIAL (Semana 1)
**Objetivo:** Infraestructura lista, equipos configurados, BD en marcha

**Tareas**
- [ ] Crear repositorio Git (GitHub/GitLab)
- [ ] Configurar CI/CD (GitHub Actions)
- [ ] Inicializar monorepo (pnpm workspaces)
- [ ] Setup local Docker Compose (PostgreSQL + PostGIS + Redis)
- [ ] Crear cuentas servicios: AWS, Stripe, Google Cloud
- [ ] Configurar .env para desarrollo
- [ ] Crear documentación técnica base
- [ ] First commit: estructura de carpetas vacía

**Deliverables**
- ✅ Repositorio operativo
- ✅ Ambiente local funcional
- ✅ Base de datos creada y con migraciones
- ✅ Todos los developers pueden hacer `pnpm dev`

**Métricas de Éxito**
- [ ] `docker-compose up` funciona en < 1 min
- [ ] `pnpm dev` inicia backend y frontend sin errores
- [ ] Prisma Studio muestra tablas vacías
- [ ] Tests básicos pasan

---

### FASE 1: AUTENTICACIÓN Y KYC (Semanas 2-4)
**Objetivo:** Usuarios registrados y verificados antes de transaccionar

**Semana 2: Auth básico**
- [ ] Endpoints de registro/login (NestJS)
- [ ] JWT con refresh tokens
- [ ] Middleware de autenticación
- [ ] Pantalla de login/registro (React Native)
- [ ] Almacenamiento local de tokens (AsyncStorage)
- [ ] Validaciones de contraseña
- [ ] Tests de auth

**Semana 3-4: KYC completo**
- [ ] Integración AWS Rekognition (OCR)
- [ ] Integración AWS Rekognition (Liveness Detection)
- [ ] Endpoint POST /kyc/upload-document
- [ ] Endpoint POST /kyc/upload-selfie
- [ ] Componentes React Native (DocumentScan, SelfieScan)
- [ ] Encriptación de documentos en S3
- [ ] Tests de KYC

**Dependencias**
- ✅ Base de datos creada
- ✅ AWS credentials configuradas
- ✅ S3 bucket creado

**Deliverables**
```
Backend:
├── POST /auth/register ✅
├── POST /auth/login ✅
├── POST /auth/refresh ✅
├── POST /kyc/start ✅
├── POST /kyc/upload-document ✅
├── POST /kyc/upload-selfie ✅
└── GET /kyc/status ✅

Mobile:
├── AuthStack (Login, Register)
├── KYCFlow (4 pantallas)
└── Profile (básico)
```

**Métricas de Éxito**
- [ ] Tasa aprobación KYC > 90%
- [ ] Proceso KYC < 3 minutos
- [ ] 0% errores en autenticación
- [ ] Tests coverage > 80%

**Criterios de Salida**
- [ ] Usuarios verificados pueden acceder a la plataforma
- [ ] KYC status reflectado correctamente en perfiles
- [ ] Documentos guardados de forma segura en S3

---

### FASE 2: MARKETPLACE INVERSO (Semanas 5-7)
**Objetivo:** Sistema de licitación geoespacial en vivo

**Semana 5: Geolocalización y creación de tickets**
- [ ] Servicio PostGIS en backend (cálculo de distancias)
- [ ] Endpoint POST /tickets (crear servicio)
- [ ] Endpoint GET /tickets (listar cercanos)
- [ ] Permiso de ubicación en mobile (GPS)
- [ ] Pantalla "Crear Ticket" (formulario)
- [ ] Pantalla "Tickets Cercanos" (lista con mapa)
- [ ] Tests de PostGIS

**Semana 6: WebSockets y notificaciones**
- [ ] Setup Socket.io en NestJS
- [ ] Gateway de tickets (WebSocket)
- [ ] Evento: nuevo_ticket → notificar técnicos
- [ ] Expo Notifications (Push)
- [ ] Pantalla de notificaciones en app
- [ ] Tests de Socket.io

**Semana 7: Cotizaciones y límite**
- [ ] Endpoint POST /quotations (enviar oferta)
- [ ] Validar límite de cotizaciones (máx 5)
- [ ] Endpoint GET /quotations (listar ofertas por ticket)
- [ ] Validar que descuenta 1 crédito
- [ ] Pantalla "Ofertas Recibidas" (cliente)
- [ ] Tests de quotations

**Dependencias**
- ✅ Fase 1 completa
- ✅ Autenticación funcionando
- ✅ KYC implementado
- ✅ Créditos en modelo BD

**Deliverables**
```
Backend:
├── POST /tickets ✅
├── GET /tickets (con filtros) ✅
├── GET /tickets/:id ✅
├── POST /quotations ✅
├── GET /quotations (por ticket) ✅
└── WebSocket eventos ✅

Mobile:
├── Permiso GPS
├── Pantalla "Crear Ticket"
├── Pantalla "Tickets Cercanos"
├── Pantalla "Mis Ofertas" (técnico)
├── Pantalla "Ofertas Recibidas" (cliente)
└── Push notifications
```

**Métricas de Éxito**
- [ ] Notificación llega en < 2 segundos
- [ ] 10-20 técnicos notificados por ticket
- [ ] Tasa respuesta > 60%
- [ ] Primer cotización en < 5 min
- [ ] 0 errores de sincronización

**Criterios de Salida**
- [ ] Cliente publica servicio → Técnicos reciben notificación → Envían ofertas
- [ ] Límite de 5 ofertas funciona
- [ ] Descuento de créditos automático

---

### FASE 3: CHAT Y AGENDAR CITAS (Semanas 8-9)
**Objetivo:** Comunicación en vivo entre cliente y técnico

**Semana 8: Chat básico**
- [ ] Endpoint POST /chat/:ticketId/messages
- [ ] Endpoint GET /chat/:ticketId/messages (histórico)
- [ ] Socket.io para mensajes en vivo
- [ ] Pantalla de Chat
- [ ] Marca mensajes como leídos
- [ ] Tests de chat

**Semana 9: Agendar citas**
- [ ] Endpoint POST /chat/:ticketId/schedule
- [ ] Componente calendario en chat
- [ ] Notificación de confirmación
- [ ] Sincronizar con transacción
- [ ] Tests de scheduling

**Dependencias**
- ✅ Fase 2 completa
- ✅ Quotations funcionando

**Deliverables**
```
Backend:
├── POST /chat/:ticketId/messages ✅
├── GET /chat/:ticketId/messages ✅
├── GET /chat/conversations ✅
├── POST /chat/:ticketId/schedule ✅
└── WebSocket chat events ✅

Mobile:
├── Pantalla Chat
├── Componente calendario
├── Marca como leído
└── Adjuntar fotos
```

**Métricas de Éxito**
- [ ] Mensaje llega en < 1 segundo
- [ ] Chat histórico carga instantáneamente
- [ ] Scheduling sin fricciones
- [ ] 0% pérdida de mensajes

**Criterios de Salida**
- [ ] Cliente y técnico pueden coordinar cita completamente en app

---

### FASE 4: TRANSACCIONALIDAD Y ESCROW (Semanas 10-12)
**Objetivo:** Pagos seguros con fondos retenidos

**Semana 10: Integración Stripe**
- [ ] Setup Stripe (testing)
- [ ] Endpoint POST /transactions/accept-quotation
- [ ] Crear Payment Intent
- [ ] Stripe 3D Secure handling
- [ ] Tests de Stripe mock

**Semana 11: Escrow y liberación**
- [ ] Implementar lógica de escrow
- [ ] Endpoint POST /transactions/:id/confirm-completion
- [ ] Captura automática del pago
- [ ] Payout a cuenta del técnico
- [ ] Notificaciones de transacción

**Semana 12: Disputas y reembolsos**
- [ ] Endpoint POST /transactions/:id/dispute
- [ ] Lógica de disputa (congelar fondos)
- [ ] Dashboard de disputas (admin)
- [ ] Reembolsos manuales
- [ ] Tests de disputas

**Dependencias**
- ✅ Fase 3 completa
- ✅ Chat funcionando
- ✅ Créditos en BD

**Deliverables**
```
Backend:
├── POST /transactions/accept-quotation ✅
├── GET /transactions/:id ✅
├── POST /transactions/:id/confirm-completion ✅
├── POST /transactions/:id/dispute ✅
├── Webhook Stripe ✅
└── Tests de Stripe ✅

Mobile:
├── Pantalla de pago (Stripe)
├── Confirmación de entrega
├── Disputa (con formulario)
└── Historial de transacciones
```

**Métricas de Éxito**
- [ ] Tasa conversión (acepta cotización → pago) > 80%
- [ ] 0% fallos de pago (retries)
- [ ] Tasa disputa < 2%
- [ ] Payout < 24 horas
- [ ] Seguridad PCI-DSS

**Criterios de Salida**
- [ ] Cliente y técnico transaccionan dinero real de forma segura
- [ ] Fondos se retienen y liberan correctamente
- [ ] Disputas se manejan sin fricciones

---

### FASE 5: CRÉDITOS Y REPUTACIÓN (Semanas 13-14)
**Objetivo:** Sistema de económico completo

**Semana 13: Créditos**
- [ ] Endpoint GET /credits/balance
- [ ] Endpoint GET /credits/packages
- [ ] Endpoint POST /credits/purchase (Stripe)
- [ ] Endpoint GET /credits/history
- [ ] Webhook de pago de créditos
- [ ] Pantalla "Comprar Créditos"
- [ ] Tests de créditos

**Semana 14: Reviews y reputación**
- [ ] Endpoint POST /reviews
- [ ] Endpoint GET /reviews/:userId
- [ ] Pantalla de dejar review (post-transacción)
- [ ] Mostrar reviews en perfil
- [ ] Cálculo de reputación
- [ ] Tests de reviews

**Dependencias**
- ✅ Fase 4 completa
- ✅ Transaccionalidad funciona

**Deliverables**
```
Backend:
├── GET /credits/balance ✅
├── GET /credits/packages ✅
├── POST /credits/purchase ✅
├── GET /credits/history ✅
├── POST /reviews ✅
├── GET /reviews/:userId ✅
└── Cálculo de reputación ✅

Mobile:
├── Pantalla "Comprar Créditos"
├── Histórico de créditos
├── Dejar review (post-transacción)
└── Ver reviews de usuario
```

**Métricas de Éxito**
- [ ] 100% de técnicos compran créditos (fase inicial)
- [ ] Tasa review completada > 70%
- [ ] Reputación correlaciona con calidad
- [ ] 0 fraudes en reputación

**Criterios de Salida**
- [ ] Economía circular: cliente paga → técnico gasta créditos → compra más
- [ ] Reputación visible en perfiles

---

### FASE 6: PULIDO Y OPTIMIZACIÓN (Semanas 15-16)
**Objetivo:** App lista para beta cerrada

**Semana 15: Perfil de usuario y escaparate**
- [ ] Endpoint GET /freelancers (búsqueda)
- [ ] Endpoint GET /freelancers/:id (perfil)
- [ ] Endpoint PATCH /freelancers/me (editar)
- [ ] Pantalla "Escaparate" (listar freelancers)
- [ ] Filtros (skill, distancia, rating)
- [ ] Actualizar perfil
- [ ] Tests de freelancers

**Semana 16: Testing, optimización y docs**
- [ ] Tests de integración (full workflows)
- [ ] Optimización de performance (load times)
- [ ] Optimización de battery (móvil)
- [ ] Documentación de usuario
- [ ] Manual de instalación
- [ ] Guía de troubleshooting
- [ ] Release notes v1.0

**Dependencias**
- ✅ Todas las fases previas completas

**Deliverables**
```
Código:
├── 100% de endpoints implementados ✅
├── Tests coverage > 85% ✅
├── Performance: load < 2s ✅
├── 0 memory leaks ✅
└── 0 crashes en mobile ✅

Documentación:
├── README completo
├── Contributing guide
├── API docs (Swagger)
├── Mobile app docs
└── Deployment guide
```

**Criterios de Salida**
- [ ] App lista para TestFlight/Beta
- [ ] Documentación completa
- [ ] Equipo entrenado en operación
- [ ] SLA de uptime > 99.5%

---

## CRONOGRAMA GANTT

```
Semana  1   2   3   4   5   6   7   8   9  10  11  12  13  14  15  16
F0      ████
F1          ████████
F2                      ████████████
F3                              ██████
F4                                  ██████████
F5                                          ██████
F6                                              ██████

F0: Setup (1 semana)
F1: Auth + KYC (3 semanas)
F2: Marketplace Inverso (3 semanas)
F3: Chat (2 semanas)
F4: Transaccionalidad (3 semanas)
F5: Créditos + Reviews (2 semanas)
F6: Pulido + Testing (2 semanas)

Total: 16 semanas
```

---

## DEPENDENCIAS Y CRÍTICOS

### Camino Crítico
```
Setup → Auth → KYC → Marketplace Inverso → Chat → Transaccionalidad → Launch
```

### Tareas Críticas (No se pueden atrasar)
| Tarea | Duración | Slack |
|-------|----------|-------|
| Setup BD + migraciones | 3 días | 0 días |
| AWS Rekognition (KYC) | 5 días | 1 día |
| Socket.io (notificaciones) | 5 días | 2 días |
| Integración Stripe | 7 días | 1 día |
| Tests de integración | 5 días | 0 días |

### Riesgos Identificados
| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|-------------|--------|-----------|
| Delay API de terceros (AWS, Stripe) | Alta | Alto | Usar mocks en desarrollo |
| Problemas PostGIS | Media | Alto | Testing temprano en dev |
| Performance de WebSocket | Media | Medio | Load testing en F2 |
| Integración pagos | Alta | Crítico | Usar sandbox Stripe desde inicio |
| Cambios requerimientos | Media | Alto | Reuniones semanales |

---

## EQUIPO Y ROLES

### Composición Recomendada (6 personas)
```
├── Tech Lead (1)
│   └── Decisiones arquitectónicas, mentoría, unblocking
├── Backend Engineers (2-3)
│   ├── Ing 1: Auth, KYC, Tickets, Chat
│   ├── Ing 2: Transactions, Créditos, Reviews
│   └── Ing 3 (opcional): DevOps, Testing, Optimización
├── Frontend Engineers (1-2)
│   └── React Native: UI/UX, navegación, integración APIs
└── DevOps/QA (1)
    └── CI/CD, Testing, Infraestructura, Monitoring
```

### Distribuición de Tareas por Fase
**Fase 1:** Backend 40%, Frontend 30%, DevOps 30%  
**Fase 2:** Backend 50%, Frontend 30%, DevOps 20%  
**Fase 3:** Backend 40%, Frontend 50%, DevOps 10%  
**Fase 4:** Backend 50%, Frontend 30%, DevOps 20%  
**Fase 5:** Backend 40%, Frontend 40%, DevOps 20%  
**Fase 6:** Backend 30%, Frontend 30%, DevOps 40%

---

## HERRAMIENTAS Y SERVICIOS

### Desarrollo
- **Git:** GitHub/GitLab
- **CI/CD:** GitHub Actions
- **IDE:** VSCode + Prettier + ESLint
- **Databases:** PostgreSQL + pgAdmin
- **API Testing:** Postman
- **Monitoring:** DataDog (producción)

### Terceros
- **Autenticación:** JWT (propio)
- **Identidad:** AWS Rekognition
- **Pagos:** Stripe
- **SMS:** Twilio (futuro)
- **Email:** SendGrid
- **Mapas:** Google Maps API

### Hosting
- **Backend:** AWS EC2 + RDS + S3
- **Mobile:** TestFlight (iOS) + Google Play Beta (Android)
- **CDN:** CloudFront
- **DNS:** Route53

---

## PRESUPUESTO ESTIMADO

### Infraestructura Mensual
```
AWS EC2 (1x t3.medium)          $30
AWS RDS (db.t3.small)            $30
AWS S3                           $10
AWS CloudFront (CDN)             $5
Redis (ElastiCache)              $15
Route53 + SSL                    $5
DataDog (monitoring)             $30
Stripe (comisiones de usuarios)  Variable (15%)
────────────────────────────────────
Total Aproximado:                $125/mes base
```

### Costos One-time
```
Dominio: $12/año
AWS Setup: $100
Desarrollo (3 meses × 6 devs): ~$120,000-180,000
────────────────────────────
Total: $120,200-180,300
```

### Costos Anuales (Post-Launch)
```
Infraestructura: $125 × 12 = $1,500
Servicios terceros: ~$500
Dominios: $15
────────────────────────
Total: ~$2,015/año
```

---

## CRITERIOS DE ÉXITO POR FASE

### Fase 1: Auth + KYC ✅
- [ ] 100 usuarios registrados
- [ ] 95% tasa aprobación KYC
- [ ] 0 security breaches
- [ ] 99.9% uptime

### Fase 2: Marketplace Inverso ✅
- [ ] 50 tickets creados
- [ ] 200+ cotizaciones enviadas
- [ ] Latencia notificación < 2s
- [ ] 60% de técnicos notificados responden

### Fase 3: Chat ✅
- [ ] 100% de transacciones tienen chat
- [ ] 95% de citas agendadas en app
- [ ] 0 pérdida de mensajes

### Fase 4: Transaccionalidad ✅
- [ ] $10,000+ en transacciones
- [ ] 0% fraude
- [ ] 99.99% payout success
- [ ] Tasa disputa < 2%

### Fase 5: Créditos + Reviews ✅
- [ ] 100% de técnicos con créditos
- [ ] 70% de reviews completadas
- [ ] Reputación visible en perfiles

### Fase 6: Launch ✅
- [ ] Documentación 100% completa
- [ ] Tests coverage > 85%
- [ ] 0 critical bugs
- [ ] Ready para 1,000 usuarios

---

## PRÓXIMOS PASOS

1. **Semana 1:** Aprobación de arquitectura
2. **Semana 1:** Crear repositorio y asignar equipo
3. **Semana 1:** Inicial setup (Docker, etc)
4. **Semana 2:** Kick-off meeting con team
5. **Daily:** Standups 15 min (9 AM)
6. **Weekly:** Review de progreso (Friday)
7. **Bi-weekly:** Demos a stakeholders

---

## CONTACTO Y ESCALATIONS

- **Tech Lead:** Para decisiones técnicas
- **Product Manager:** Para cambios de scope
- **CEO:** Para decisiones estratégicas
- **Incident Channel:** Slack #production-incidents

---

**Documento versión:** 1.0  
**Última actualización:** Mayo 2026  
**Próxima revisión:** Después de Fase 1

