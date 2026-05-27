# 🔍 AUDITORÍA PROFUNDA — ANBAY Servicios

**Fecha:** Mayo 2026  
**Alcance:** 164 archivos de código fuente, 32 rutas API, 12 pantallas móviles, 3 librerías, 2 mini-servicios  
**Referencia:** Documentos de arquitectura en `upload/` (PRD v3.0, Módulos Detallados, API Endpoints, Roadmap)

---

## 📊 RESUMEN EJECUTIVO

| Área | Total | Implementado | Parcial | Faltante |
|------|-------|-------------|---------|----------|
| **Endpoints API planificados** | 30 | 14 (47%) | 4 (13%) | **12 (40%)** |
| **Pantallas móviles** | 12 | 10 (83%) | 2 huérfanas | — |
| **Modelos Prisma** | 15 | 12 (80%) | — | **3 (20%)** |
| **Seguridad (JWT Auth)** | — | **0%** | — | **CRÍTICO** |
| **Validación (Zod)** | — | **0%** | — | **CRÍTICO** |
| **Accesibilidad (ARIA)** | — | **0%** | — | **CRÍTICO** |
| **Eje 1 (Talento)** | 70% | — | 30% mock | — |
| **Eje 2 (Jobs)** | **0% real** | — | 100% mock | **CRÍTICO** |
| **Eje 3 (Servicios)** | 85% | — | 15% | — |

### Veredicto General
> **El proyecto tiene la estructura básica funcional, pero NO está listo para producción.** Hay vulnerabilidades de seguridad críticas (sin autenticación JWT), faltan modelos de datos esenciales (Review, JobPosting), el Eje 2 es completamente mock, y la accesibilidad es nula.

---

## 🔴 CRÍTICOS — Seguridad y Fundamentos

### C1. SIN AUTENTICACIÓN JWT EN NINGÚN ENDPOINT
- **Impacto:** Cualquier usuario puede impersonar a cualquier otro usuario pasando un `userId` arbitrario en body/query
- **Detalle:** No existe `middleware.ts`, no hay utilidad `auth()`, no hay verificación de token en ninguna de las 32 rutas
- **Archivos:** TODOS los archivos en `src/app/api/`
- **Acción:** Implementar JWT middleware con `jsonwebtoken` + `NextRequest`

### C2. HASHING DE CONTRASEÑA CON SHA-256 (INSEGURO)
- **Impacto:** Vulnerable a rainbow table attacks
- **Detalle:** `auth/register` usa `crypto.createHash('sha256')`, `auth/login` compara en texto plano como fallback
- **Archivos:** `src/app/api/auth/register/route.ts`, `src/app/api/auth/login/route.ts`
- **Acción:** Migrar a `bcryptjs` (compatible con bun)

### C3. SIN VALIDACIÓN DE INPUT (Zod)
- **Impacto:** Inyección de datos malformados, errores de runtime
- **Detalle:** Cero rutas usan Zod/Joi. Toda validación es manual con `if(!field)` inconsistente
- **Archivos:** TODAS las rutas API
- **Acción:** Crear schemas Zod en `src/schemas/` y aplicar con middleware

### C4. ENDPOINT `/api/seed` SIN PROTECCIÓN
- **Impacto:** Cualquiera puede borrar y recrear toda la base de datos
- **Detalle:** POST público sin auth ni reCAPTCHA que hace `db.$executeRawUnsafe("DELETE FROM...")`
- **Archivo:** `src/app/api/seed/route.ts`
- **Acción:** Eliminar o proteger con ADMIN_SECRET

### C5. SIN TRANSACCIONES DE BASE DE DATOS
- **Impacto:** Inconsistencia de datos si falla a mitad de operación
- **Detalle:** Operaciones complejas (aceptar bid + rechazar otros + actualizar ticket) no usan `db.$transaction()`
- **Archivos:** `accept/route.ts`, `complete/route.ts`, `bids/route.ts`
- **Acción:** Envolver en `prisma.$transaction()`

---

## 🔴 CRÍTICOS — Modelos de Datos Faltantes

### C6. SIN MODELO `Review` EN PRISMA
- **Impacto:** Las reviews se guardan como `Notification` — no se pueden consultar, promediar ni gestionar
- **Detalle:** El endpoint `/tickets/[id]/review` escribe en tabla `notifications`, no hay modelo dedicado
- **Acción:** Crear modelo Review con relación a Bid + User

### C7. SIN MODELOS `JobPosting` Y `JobApplication`
- **Impacto:** El Eje 2 (Busco Empleo) es 100% mock porque no hay backend
- **Detalle:** `axis-jobs-screen.tsx` usa `DEMO_JOBS` hardcodeados. No hay tabla, no hay API
- **Acción:** Crear modelos + endpoints `/api/jobs`, `/api/jobs/[id]/apply`

### C8. MODELO `Payment` SIN RELACIONES
- **Impacto:** La tabla Payment es huérfana — no se puede consultar via `user.payments`
- **Detalle:** Le falta `user User @relation(...)` y al User le falta `payments Payment[]`
- **Acción:** Agregar relaciones + `@@index([userId, status])`

---

## 🔴 CRÍTICOS — Funcionalidad Rota o Incompleta

### C9. EJE 2 (JOBS) ES 100% MOCK
- **Impacto:** Funcionalidad core del negocio no funciona
- **Detalle:** 
  - 5 empleos hardcodeados en `DEMO_JOBS`
  - "Postular" es un `setTimeout(1200)` no-op
  - "Publicar Vacante" simula envío sin API
  - Cero endpoints reales para jobs
- **Archivo:** `src/components/mobile/axis-jobs-screen.tsx`

### C10. GPS HARDCODEADO EN CREAR SOLICITUD
- **Impacto:** Todos los servicios se crean en la misma coordenada fija
- **Detalle:** `latitude: 7.8939, longitude: -72.5076` hardcodeado en `CreateRequestDialog`
- **Archivo:** `src/components/mobile/create-request-dialog.tsx`
- **Acción:** Usar `navigator.geolocation.getCurrentPosition()`

### C11. USUARIO HARDCODEADO EN PAGE.TSX
- **Impacto:** La app siempre inicia sesión con el primer usuario del seed
- **Detalle:** `page.tsx` llama `/api/seed`, luego crea usuario fake con `maria@ejemplo.com`
- **Archivo:** `src/app/page.tsx` (líneas 441-454)
- **Acción:** Implementar flujo real de login/registro

### C12. SUBIDA DE ARCHIVOS NO IMPLEMENTADA
- **Impacto:** KYC no puede subir documentos reales
- **Detalle:** `/api/upload` valida pero no sube nada. Comentario dice "In production: Firebase Admin SDK"
- **Archivo:** `src/app/api/upload/route.ts`

### C13. COMPONENTES HUÉRFANOS (no se renderizan)
- **Detalle:** `ExploreScreen` y `JobsFeedScreen` existen pero nunca se importan en `page.tsx`
- **Archivos:** `explore-screen.tsx`, `jobs-feed-screen.tsx`
- **Acción:** Integrar en navegación o eliminar

---

## 🟡 ALTOS — Arquitectura vs Implementación

### A1. 12 ENDPOINTS DEL PLAN NO EXISTEN

| Endpoint Planificado | Estado | Nota |
|---|---|---|
| `POST /auth/refresh` | ❌ Faltante | No hay renovación de tokens |
| `POST /auth/logout` | ❌ Faltante | No hay cierre de sesión |
| `GET /users/me` | ❌ Faltante | No hay perfil propio |
| `GET /users/:userId` | ❌ Faltante | No hay perfil público |
| `GET /credits/packages` | ❌ Faltante | Paquetes hardcodeados en buy-credits |
| `GET /credits/history` | ⚠️ Parcial | Mezclado con wallet GET |
| `POST /transactions/:id/dispute` | ❌ Faltante | Sin sistema de disputas |
| `GET /transactions/:id` | ❌ Faltante | Sin detalle de transacción |
| `GET /reviews/:userId` | ❌ Faltante | Sin listado de reviews |
| `GET /freelancers/:id` | ❌ Faltante | Sin perfil individual |
| `PATCH /freelancers/me` | ❌ Faltante | Sin edición de perfil |
| `POST /chat/:id/schedule` | ❌ Faltante | Sin agendar cita |

### A2. NAVEGACIÓN SIN URLs (solo estado React)
- **Impacto:** No funciona botón "Atrás", no hay deep linking, no hay SSR
- **Detalle:** Toda la navegación usa `activeTab`, `activeAxis`, `subScreen` en estado React
- **Archivo:** `src/app/page.tsx` (~787 líneas monolítico)

### A3. SIN ACCESIBILIDAD (ARIA)
- **Detalle:** Ningún componente tiene `aria-label`, `role`, `aria-current`, `aria-live`
- **Modales:** Sin `role="dialog"`, sin focus trap, sin Escape key
- **Tab bars:** Sin `aria-selected`, sin `role="tablist"`
- **Archivos:** TODOS los componentes en `src/components/mobile/`

### A4. SIN `<Toaster />` EN LAYOUT
- **Detalle:** `ProfileScreen` y `BiddingView` usan `toast` de sonner pero `layout.tsx` no monta `<Toaster />`
- **Impacto:** Las toasts no se muestran visualmente

### A5. STATS FABRICADOS SIN API REAL
- **Detalle:** HomeScreen: `"2,400+"`, `"850+"`, `"4.8★"`. ProfileScreen: `"23 servicios"`, `"4.8 rating"`
- **Impacto:** Datos engañosos para el usuario

### A6. BOTONES MUERTOS
- "Cerrar sesión" en Perfil → sin `onClick`
- "Chat" y "Contratar" en talent cards → sin handler
- "Ver todos" en AxisTalent → sin navegación
- "Agendar cita" en Chat → submit no hace nada
- "En línea" en Chat → siempre true

### A7. SIN RATE LIMITING
- **Detalle:** Ningún endpoint tiene rate limiting
- **Impacto:** Vulnerable a abuso/DoS

### A8. SIN BORDES DE ERROR (Error Boundaries)
- **Detalle:** Ningún componente envuelve con error boundary
- **Impacto:** Un error en renderizado rompe toda la app

---

## 🟡 ALTOS — Configuración y Infraestructura

### B1. VARIABLES DE ENTORNO FALTANTES

| Variable | Necesaria Para | Severidad |
|---|---|---|
| `NEXTAUTH_SECRET` | NextAuth sessions | 🔴 CRÍTICO |
| `NEXTAUTH_URL` | Auth callbacks | 🔴 CRÍTICO |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe en cliente | 🔴 CRÍTICO |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Push notifications | 🔴 CRÍTICO |
| `NEXT_PUBLIC_APP_URL` | Stripe redirects | 🟡 ALTO |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | reCAPTCHA cliente | 🟡 ALTO |

### B2. reCAPTCHA SITE KEY HARDCODEADA EN 3 ARCHIVOS
- `src/lib/recaptcha.ts` línea 13
- `src/hooks/use-recaptcha.ts` línea 85
- `src/app/layout.tsx` línea 44
- **Acción:** Mover a `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`

### B3. STRIPE API VERSION FUTURA
- **Detalle:** `'2025-06-30.basil'` puede no existir aún
- **Archivo:** `src/lib/stripe.ts`
- **Acción:** Verificar o cambiar a versión estable

### B4. `next.config.ts` PELIGROSO
- `typescript.ignoreBuildErrors: true` → Oculta TODOS los errores TS
- `reactStrictMode: false` → Oculta bugs de efectos duplicados
- Sin headers de seguridad (CSP, X-Frame-Options)
- Sin configuración de imágenes externas

### B5. ESLINT DESACTIVADO
- 30+ reglas apagadas incluyendo `no-unused-vars`, `prefer-const`, `no-console`
- **Impacto:** El linter no detecta código muerto ni errores obvios

### B6. DB LOG EN PRODUCCIÓN
- `log: ['query']` en Prisma logea TODAS las queries SQL
- **Archivo:** `src/lib/db.ts`
- **Acción:** Condicionar a `NODE_ENV === 'development'`

---

## 🟢 MEDIOS — Código y Calidad

### M1. DUPLICACIÓN DE CÓDIGO
- `formatCOP()` duplicado en 6+ archivos → mover a `src/lib/utils.ts`
- `categoryIcons` duplicado en 3 archivos → crear constante compartida

### M2. STORE `useUIStore` ES CÓDIGO MUERTO
- Definido en `store/marketplace.ts` pero nunca importado

### M3. FIRESTORE RULES DEMASIADO PERMISSIVAS
- `allow read: if true` en perfiles freelancer → cualquiera puede leer datos

### M4. NOTIFICATION SERVICE CORS `*`
- Permite conexiones desde cualquier dominio

### M5. BUG EN GEOHASH `BORDERS_ODD`
- Clave duplicada `s` que sobreescribe la primera → debería ser `w`

### M6. VAPID PUBLIC KEY VACÍA
- `notificationSender.ts` pasa string vacío como public key

### M7. SERVICE WORKER HARDCODE
- `sw.js` solo funciona en `localhost:3000` → fallará en producción

### M8. FIREBASE BACKEND `.env.example` CON API KEY REAL
- Contiene lo que parece ser una API key real de Google

---

## 📋 PLAN DE ACCIÓN PRIORIZADO

### 🔴 FASE 1 — Seguridad Crítica (3-5 días)
| # | Tarea | Esfuerzo |
|---|---|---|
| 1.1 | Implementar JWT auth middleware | 1 día |
| 1.2 | Migrar passwords a bcryptjs | 2 horas |
| 1.3 | Crear schemas Zod para todas las rutas | 1 día |
| 1.4 | Proteger/eliminar `/api/seed` | 30 min |
| 1.5 | Envolver operaciones complejas en `$transaction()` | 3 horas |
| 1.6 | Agregar variables de entorno faltantes | 1 hora |

### 🔴 FASE 2 — Datos y Backend (3-5 días)
| # | Tarea | Esfuerzo |
|---|---|---|
| 2.1 | Crear modelo `Review` + migración | 3 horas |
| 2.2 | Crear modelos `JobPosting` + `JobApplication` | 3 horas |
| 2.3 | Agregar relaciones faltantes a `Payment` | 1 hora |
| 2.4 | Implementar endpoints faltantes (12) | 2 días |
| 2.5 | Implementar upload real a Firebase Storage | 1 día |
| 2.6 | Crear `/api/users/me` y `/api/freelancers/:id` | 3 horas |

### 🟡 FASE 3 — Frontend y UX (3-5 días)
| # | Tarea | Esfuerzo |
|---|---|---|
| 3.1 | Montar `<Toaster />` en layout.tsx | 15 min |
| 3.2 | Implementar geolocalización real | 2 horas |
| 3.3 | Implementar flujo real login/registro | 1 día |
| 3.4 | Construir Eje 2 con API real | 2 días |
| 3.5 | Integrar componentes huérfanos | 3 horas |
| 3.6 | Implementar agendar cita en Chat | 3 horas |
| 3.7 | Agregar error boundaries | 2 horas |
| 3.8 | Reemplazar stats fabricados con API | 2 horas |

### 🟡 FASE 4 — Calidad y Accesibilidad (2-3 días)
| # | Tarea | Esfuerzo |
|---|---|---|
| 4.1 | ARIA labels, roles, focus traps en todos los componentes | 1 día |
| 4.2 | Refactor `formatCOP` y `categoryIcons` a utils compartidas | 2 horas |
| 4.3 | Habilitar ESLint rules importantes | 1 hora |
| 4.4 | Corregir `next.config.ts` (strictMode, ignoreBuildErrors) | 30 min |
| 4.5 | Corregir bugs geohash, service worker, VAPID | 2 horas |
| 4.6 | Limpiar código muerto (`useUIStore`, etc.) | 1 hora |

---

## 📈 MÉTRICAS DE COBERTURA

```
Autenticación JWT:        0% ████████████████████ → 100%
Validación Zod:          0% ████████████████████ → 100%
Endpoints API:          47% ████████████░░░░░░░░ → 95%
Modelos Prisma:          80% ██████████████████░░ → 100%
Accesibilidad ARIA:       0% ████████████████████ → 80%
Eje 2 (Jobs) Backend:    0% ████████████████████ → 100%
Error Boundaries:        0% ████████████████████ → 100%
Rate Limiting:           0% ████████████████████ → 100%
Upload Real:             0% ████████████████████ → 100%

ESTADO ACTUAL DEL PROYECTO: ████░░░░░░ ~35% para producción
```

---

**Reporte generado automáticamente** — Auditoría completa de ANBAY Servicios  
**Próximo paso recomendado:** Iniciar FASE 1 (Seguridad Crítica) inmediatamente
