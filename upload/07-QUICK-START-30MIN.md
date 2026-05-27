# 🚀 QUICK START - GUÍA DE INSTALACIÓN EN 30 MINUTOS

**Para:** Developers que quieren empezar a código  
**Duración:** 30 minutos (ambiente local completo)  
**Resultado:** App móvil + Backend corriendo en localhost

---

## PREREQUISITOS

```bash
# Verificar versiones instaladas
node --version          # debe ser v20+ 
npm --version
docker --version
docker-compose --version
git --version

# Instalar si no tienes
# macOS:
brew install node docker docker-compose git

# Ubuntu:
sudo apt install nodejs npm docker.io docker-compose git

# Windows: Descargar instaladores desde sitios oficiales
```

---

## PASO 1: CLONAR Y SETUP MONOREPO (5 MIN)

```bash
# Clonar repositorio
git clone https://github.com/tu-org/plataforma-servicios.git
cd plataforma-servicios

# Instalar pnpm (gestor monorepo)
npm install -g pnpm

# Instalar todas las dependencias
pnpm install

# Verificar estructura
ls -la apps/
# Debería mostrar: backend, mobile

pnpm -r --version
# Debería mostrar versiones de ambos workspaces
```

---

## PASO 2: INICIAR INFRAESTRUCTURA CON DOCKER (5 MIN)

```bash
# Desde raíz del proyecto
docker-compose up -d

# Verificar que todos estén corriendo
docker-compose ps

# Debería mostrar:
# servicios-postgres     | 5432 | Healthy
# servicios-redis        | 6379 | Healthy
# servicios-pgadmin      | 80   | Healthy
# servicios-localstack   | 4566 | Up
```

```bash
# Esperar 10 segundos a que PostgreSQL esté listo
sleep 10

# Verificar conexión a BD
docker-compose exec postgres psql -U servicios_user -d servicios_db -c "SELECT 1"
# Debería retornar: (1 row)
```

---

## PASO 3: CONFIGURAR VARIABLES DE ENTORNO (2 MIN)

```bash
# Backend
cd apps/backend
cp .env.example .env

# Editar .env con valores locales
cat .env
# DATABASE_URL="postgresql://servicios_user:servicios_password@localhost:5432/servicios_db"
# JWT_SECRET="dev-secret-key"
# AWS_REGION="us-east-1"
# etc.
```

```bash
# Mobile
cd ../mobile

# No necesita .env para desarrollo local
# La URL de API está en src/services/api.ts
```

---

## PASO 4: SETUP BASE DE DATOS (5 MIN)

```bash
# Desde apps/backend
cd apps/backend

# Instalar Prisma CLI
pnpm add -D prisma

# Crear migración inicial (si no existe)
npx prisma migrate dev --name init

# Ejecutar seed con datos de prueba
npx prisma db seed

# Debería mostrar:
# ✅ Seed completado exitosamente!
# Cliente: cliente@example.com / password: password123
# Freelancer: freelancer@example.com / password: password123
```

```bash
# Abrir Prisma Studio (optional, para inspeccionar BD)
npx prisma studio
# Se abre en http://localhost:5555
# Puedes ver todas las tablas y datos
```

---

## PASO 5: INICIAR BACKEND (5 MIN)

```bash
# Desde apps/backend
cd apps/backend

# Terminal nueva (o en background)
pnpm dev

# Debería mostrar:
# ✓ Compiled successfully
# [NestJS] 1/1 - 05/26/2026, 10:30:00 AM     LOG [NestFactory] Starting Nest application...
# [Nest] 1234  - 05/26/2026 10:30:01 AM     LOG [InstanceLoader] AppModule dependencies initialized
# [Nest] 1234  - 05/26/2026 10:30:01 AM     LOG [RouterExplorer] Mapped {/api/v1, GET} route
# ...
# [Nest] 1234  - 05/26/2026 10:30:02 AM     LOG Server running on http://localhost:3000
```

```bash
# En otra terminal, verificar que está corriendo
curl http://localhost:3000/health
# Debería retornar: {"status":"ok"}
```

---

## PASO 6: INICIAR FRONTEND MÓVIL (5 MIN)

```bash
# Desde apps/mobile (nueva terminal)
cd apps/mobile

# Instalar expo CLI
npm install -g expo-cli

# Iniciar Expo
pnpm dev

# Debería mostrar:
# › Press s to switch to Expo Go
# › Press a to open Android emulator
# › Press i to open iOS simulator
# › Press w to open in web browser
# › Press r to reload
# › Press q to quit
```

```bash
# Opción 1: Abrir en web (más fácil)
# Presionar: w
# Se abre http://localhost:8081 en navegador

# Opción 2: Emulador Android
# Presionar: a
# (Requiere Android Studio instalado)

# Opción 3: Emulador iOS (macOS only)
# Presionar: i
# (Requiere Xcode instalado)
```

---

## PASO 7: VERIFICAR QUE TODO FUNCIONA (3 MIN)

### Backend

```bash
# Test 1: Health check
curl http://localhost:3000/health
# Respuesta: {"status":"ok"}

# Test 2: Swagger docs
open http://localhost:3000/api/docs
# Debería mostrar todos los endpoints

# Test 3: Crear usuario
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "phone": "+573001234567",
    "password": "TestPassword123",
    "firstName": "Test",
    "lastName": "User",
    "role": "CLIENT"
  }'

# Debería retornar:
# {
#   "id": "usr_xxx",
#   "email": "test@example.com",
#   "accessToken": "eyJhbGciOiJIUzI1NiIs...",
#   ...
# }
```

### Base de Datos

```bash
# Ver esquema
cd apps/backend
npx prisma studio
# Se abre en http://localhost:5555
# Puedes ver usuarios, tickets, etc
```

### Frontend

```bash
# Si abriste en web (w), debería mostrar:
# - Logo de la app
# - Pantalla de login
# - Botón "Registrarse"
```

---

## ESTRUCTURA DE CARPETAS DESPUÉS DE SETUP

```
plataforma-servicios/
├── docker-compose.yml           ✅ Servicios (PostgreSQL, Redis, etc)
├── pnpm-workspace.yaml          ✅ Monorepo config
├── package.json                 ✅ Root scripts
│
├── apps/
│   ├── backend/
│   │   ├── src/
│   │   │   ├── main.ts          ← Punto de entrada
│   │   │   ├── app.module.ts
│   │   │   └── modules/
│   │   ├── prisma/
│   │   │   ├── schema.prisma    ← BD schema
│   │   │   └── migrations/
│   │   ├── .env                 ✅ Variables (generado)
│   │   ├── package.json         ✅ Dependencias
│   │   └── tsconfig.json        ✅ TypeScript config
│   │
│   └── mobile/
│       ├── app/                 ← React Native código
│       ├── app.json             ✅ Expo config
│       ├── .env.local           (opcional)
│       ├── package.json         ✅ Dependencias
│       └── tsconfig.json        ✅ TypeScript config
│
├── packages/
│   ├── shared-types/            (futuro)
│   └── shared-utils/            (futuro)
│
└── docs/
    ├── 00-RESUMEN-EJECUTIVO.md
    ├── 01-ARQUITECTURA-MAESTRO.md
    └── ...

```

---

## COMANDOS ÚTILES

### Desarrollo

```bash
# Desde raíz: Iniciar backend + mobile en paralelo
pnpm dev

# Solo backend
pnpm -F backend dev

# Solo mobile
pnpm -F mobile dev

# Ver logs en tiempo real
docker-compose logs -f postgres
docker-compose logs -f redis
```

### Base de Datos

```bash
cd apps/backend

# Crear migración (cuando modifiques schema.prisma)
npx prisma migrate dev --name nombre_descriptivo

# Ver cambios pendientes
npx prisma migrate status

# Rollback última migración
npx prisma migrate resolve --rolled-back nombre_migration

# Reiniciar BD (borrar todo)
npx prisma migrate reset --force
npx prisma db seed
```

### Testing

```bash
cd apps/backend

# Ejecutar tests
pnpm test

# Tests en watch mode
pnpm test:watch

# Coverage
pnpm test:cov
```

### Código

```bash
# Linting
pnpm -r lint

# Formatear código
pnpm -r format

# Type checking
pnpm -r tsc --noEmit
```

---

## TROUBLESHOOTING

### Error: "PostgreSQL connection refused"

```bash
# Solución: Esperar a que PostgreSQL esté listo
docker-compose logs postgres
# Si dice "accepting connections", está listo

# Si no, reiniciar:
docker-compose down
docker-compose up -d
sleep 15
```

### Error: "Port 5432 already in use"

```bash
# Otra instancia de PostgreSQL está usando el puerto
# Opción 1: Cambiar puerto en docker-compose.yml
# Opción 2: Matar proceso:
lsof -i :5432
kill -9 <PID>
```

### Error: "Prisma Client not found"

```bash
cd apps/backend
pnpm install
npx prisma generate
```

### Error: "Cannot find module 'react-native'"

```bash
cd apps/mobile
pnpm install
npm cache clean --force
```

### Error: "Expo connection refused"

```bash
# Reiniciar Expo
# Presionar Ctrl+C en terminal
pnpm dev
# O abrir directamente:
npx expo start
```

### Backend no se conecta desde mobile

```bash
# En desarrollo local:
# 1. Asegúrate que backend está corriendo: http://localhost:3000/health
# 2. En mobile, la API URL debe ser: http://10.0.2.2:3000 (Android)
#    o http://localhost:3000 (iOS simulator/web)
# 3. Está en apps/mobile/src/services/api.ts

# Si cambiaste, reinicia Expo:
pnpm dev
```

---

## FLUJO DE DESARROLLO DÍA A DÍA

### Día 1: Setup

```bash
# 1. Clonar repositorio
git clone <url>
cd plataforma-servicios

# 2. Instalar dependencias
pnpm install

# 3. Iniciar docker
docker-compose up -d

# 4. Setup BD
cd apps/backend
npx prisma migrate dev --name init
npx prisma db seed

# 5. Iniciar backend
pnpm dev

# 6. En otra terminal, iniciar mobile
cd apps/mobile
pnpm dev
# Presionar: w (web)

# 7. Abrir navegador
open http://localhost:8081
```

### Día 2+: Desarrollo normal

```bash
# Terminal 1: Backend
cd apps/backend && pnpm dev

# Terminal 2: Mobile
cd apps/mobile && pnpm dev

# Terminal 3: Opcional - Prisma Studio
cd apps/backend && npx prisma studio

# Terminal 4: Opcional - Ver logs
docker-compose logs -f postgres
```

---

## CREDENCIALES DE PRUEBA (SEED)

Después de ejecutar `npx prisma db seed`:

### Cliente
```
Email: cliente@example.com
Contraseña: password123
Rol: CLIENT
```

### Freelancer (Técnico)
```
Email: freelancer@example.com
Contraseña: password123
Rol: FREELANCER
Skills: Plomería, Electricidad
Rating: 4.8 ⭐
```

### Acceder a BD directamente
```bash
# PgAdmin web UI
open http://localhost:5050
# Email: admin@example.com
# Contraseña: admin
```

---

## SIGUIENTE PASO

Una vez que el ambiente esté listo:

1. Lee **04-MODULOS-DETALLADOS.md** (tu módulo)
2. Lee **05-API-ENDPOINTS.md** (endpoints a implementar)
3. Crea una rama feature:
   ```bash
   git checkout -b feature/mi-modulo
   ```
4. Empieza a código
5. Tests: `pnpm test`
6. Commit: `git commit -m "feat: descripción"`
7. Push: `git push origin feature/mi-modulo`
8. Pull request

---

## RECUERDA

```
✅ Backend corre en: http://localhost:3000
✅ Mobile en web: http://localhost:8081
✅ BD en: localhost:5432
✅ PgAdmin en: http://localhost:5050
✅ Prisma Studio en: http://localhost:5555
✅ Redis en: localhost:6379
```

---

¿Ambiente listo? 🎉  
→ Ahora lee **04-MODULOS-DETALLADOS.md** y empieza a implementar tu módulo.

