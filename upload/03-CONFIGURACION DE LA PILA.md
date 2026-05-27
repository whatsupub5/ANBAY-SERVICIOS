# 🔧 STACK TECNOLÓGICO - GUÍA OPERATIVA

## 1. INICIALIZACIÓN DEL MONOREPO

### 1.1 Crear estructura base
```bash
# Crear carpeta raíz
mkdir plataforma-servicios
cd plataforma-servicios

# Inicializar git
git init
git config user.name "Dev Team"
git config user.email "dev@plataforma-servicios.com"

# Crear .gitignore
cat > .gitignore << 'EOF'
node_modules/
dist/
.env
.env.local
.env.*.local
*.log
.DS_Store
.idea/
.vscode/
*.swp
*.swo
coverage/
.next/
out/
build/
.expo/
.env.production
EOF

# Inicializar pnpm workspace (monorepo)
npm install -g pnpm
echo '{
  "packages": [
    "apps/mobile",
    "apps/backend",
    "packages/*"
  ]
}' > pnpm-workspace.yaml

# Crear estructura de carpetas
mkdir -p apps/{mobile,backend}
mkdir -p packages/{shared-types,shared-utils}
```

### 1.2 Archivo raíz package.json
```json
{
  "name": "plataforma-servicios",
  "version": "1.0.0",
  "description": "Marketplace de servicios con geolocalización y KYC",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "pnpm -r --parallel run dev",
    "build": "pnpm -r run build",
    "test": "pnpm -r run test",
    "lint": "pnpm -r run lint",
    "format": "pnpm -r run format"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0"
  },
  "engines": {
    "node": ">=20.0.0",
    "pnpm": ">=8.0.0"
  }
}
```

---

## 2. BACKEND (NestJS)

### 2.1 Inicializar proyecto
```bash
cd apps/backend

# Crear proyecto con NestJS CLI
npm install -g @nestjs/cli
nest new . --package-manager pnpm --skip-git

# O instalar dependencias manualmente
pnpm install @nestjs/core @nestjs/common @nestjs/platform-express typescript
```

### 2.2 Archivo: apps/backend/package.json
```json
{
  "name": "backend",
  "version": "1.0.0",
  "description": "NestJS Backend - Marketplace de Servicios",
  "main": "dist/main.js",
  "scripts": {
    "dev": "nest start --watch",
    "build": "nest build",
    "start": "node dist/main",
    "start:debug": "nest start --debug --watch",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "lint": "eslint \"src/**/*.ts\"",
    "format": "prettier --write \"src/**/*.ts\""
  },
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/core": "^10.0.0",
    "@nestjs/jwt": "^11.0.0",
    "@nestjs/passport": "^10.0.0",
    "@nestjs/platform-express": "^10.0.0",
    "@nestjs/typeorm": "^9.0.0",
    "@nestjs/websockets": "^10.0.0",
    "@nestjs/socket.io": "^10.0.0",
    "@prisma/client": "^5.0.0",
    "bcrypt": "^5.1.0",
    "passport": "^0.6.0",
    "passport-jwt": "^4.0.0",
    "stripe": "^12.0.0",
    "aws-sdk": "^2.1000.0",
    "joi": "^17.0.0",
    "class-transformer": "^0.5.0",
    "class-validator": "^0.14.0",
    "axios": "^1.4.0",
    "uuid": "^9.0.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.0.0",
    "@nestjs/schematics": "^10.0.0",
    "@nestjs/testing": "^10.0.0",
    "@types/bcrypt": "^5.0.0",
    "@types/express": "^4.17.0",
    "@types/jest": "^29.0.0",
    "@types/node": "^20.0.0",
    "@typescript-eslint/eslint-plugin": "^6.0.0",
    "@typescript-eslint/parser": "^6.0.0",
    "eslint": "^8.0.0",
    "jest": "^29.0.0",
    "prettier": "^3.0.0",
    "ts-jest": "^29.0.0",
    "typescript": "^5.0.0",
    "prisma": "^5.0.0"
  }
}
```

### 2.3 Archivo: apps/backend/tsconfig.json
```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2021",
    "lib": ["ES2021"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "resolveJsonModule": true,
    "allowSyntheticDefaultImports": true,
    "baseUrl": "./",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### 2.4 Archivo: apps/backend/.env.example
```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/servicios_db"
DATABASE_SSL=false

# JWT
JWT_SECRET="your-super-secret-key-change-in-production"
JWT_EXPIRATION="24h"
JWT_REFRESH_SECRET="your-super-secret-refresh-key"
JWT_REFRESH_EXPIRATION="7d"

# AWS Rekognition (KYC)
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="your-access-key"
AWS_SECRET_ACCESS_KEY="your-secret-key"
AWS_S3_BUCKET="servicios-media"
AWS_S3_CDN_URL="https://cdn.servicios.com"

# Stripe
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_PUBLIC_KEY="pk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

# Google Maps
GOOGLE_MAPS_API_KEY="your-api-key"

# Socket.io
SOCKET_IO_CORS_ORIGIN="http://localhost:3000,http://localhost:8081"

# Redis (para cache y socket.io adapter)
REDIS_URL="redis://localhost:6379"

# Logging
LOG_LEVEL="debug"
LOG_FILE="./logs/app.log"

# Server
NODE_ENV="development"
PORT=3000
API_URL="http://localhost:3000"
API_PREFIX="/api/v1"

# Sendgrid (para emails)
SENDGRID_API_KEY="your-api-key"
SENDGRID_FROM_EMAIL="noreply@plataforma-servicios.com"
```

### 2.5 Archivo: apps/backend/prisma/.env
```env
DATABASE_URL="postgresql://user:password@localhost:5432/servicios_db"
```

### 2.6 Archivo: apps/backend/prisma/seed.ts
```typescript
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed de base de datos...');

  // Limpiar datos existentes
  await prisma.review.deleteMany({});
  await prisma.chatMessage.deleteMany({});
  await prisma.transaction.deleteMany({});
  await prisma.quotation.deleteMany({});
  await prisma.serviceTicket.deleteMany({});
  await prisma.freelancerProfile.deleteMany({});
  await prisma.kycVerification.deleteMany({});
  await prisma.user.deleteMany({});

  // Crear usuario cliente
  const client = await prisma.user.create({
    data: {
      email: 'cliente@example.com',
      phone: '+573001234567',
      passwordHash: await bcrypt.hash('password123', 12),
      role: 'CLIENT',
      firstName: 'Juan',
      lastName: 'Pérez',
      profilePhotoUrl: 'https://via.placeholder.com/150',
      bio: 'Soy un cliente normal',
      latitude: 12.1835,
      longitude: -71.2500,
      kycStatus: 'VERIFIED',
      kycVerifiedAt: new Date(),
      creditBalance: 100,
      reputationScore: 4.5,
    },
  });

  // Crear usuario freelancer
  const freelancer = await prisma.user.create({
    data: {
      email: 'freelancer@example.com',
      phone: '+573009876543',
      passwordHash: await bcrypt.hash('password123', 12),
      role: 'FREELANCER',
      firstName: 'Carlos',
      lastName: 'García',
      profilePhotoUrl: 'https://via.placeholder.com/150',
      bio: 'Plomero y electricista profesional',
      latitude: 12.1835,
      longitude: -71.2500,
      kycStatus: 'VERIFIED',
      kycVerifiedAt: new Date(),
      reputationScore: 4.8,
      freelancerProfile: {
        create: {
          skills: ['Plomería', 'Electricidad', 'Reparación de electrodomésticos'],
          hourlyRate: 50000,
          availabilityStatus: 'AVAILABLE',
          serviceRadiusKm: 10,
          responseTimeMinutes: 15,
          totalJobsCompleted: 45,
          averageRating: 4.8,
        },
      },
    },
    include: { freelancerProfile: true },
  });

  // Crear ticket de servicio
  const ticket = await prisma.serviceTicket.create({
    data: {
      clientId: client.id,
      title: 'Reparación de nevera urgente',
      description: 'Mi nevera dejó de funcionar, necesito que alguien la revise hoy',
      category: 'Reparación de electrodomésticos',
      latitude: 12.1835,
      longitude: -71.2500,
      locationAddress: 'Calle 5 #123, Cúcuta',
      budgetMin: 50000,
      budgetMax: 150000,
      urgencyLevel: 'HIGH',
      quotationLimit: 5,
    },
  });

  // Crear cotización
  const quotation = await prisma.quotation.create({
    data: {
      ticketId: ticket.id,
      freelancerId: freelancer.id,
      proposedPrice: 100000,
      estimatedDurationHours: 2,
      description: 'Puedo revisar y reparar hoy mismo',
      status: 'SENT',
    },
  });

  console.log('✅ Seed completado exitosamente!');
  console.log(`
    Cliente: ${client.email} / password: password123
    Freelancer: ${freelancer.email} / password: password123
    Ticket creado: ${ticket.id}
    Cotización creada: ${quotation.id}
  `);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

### 2.7 Inicializar Prisma
```bash
cd apps/backend

# Instalar Prisma
pnpm add -D prisma @prisma/client

# Inicializar
npx prisma init

# Crear migración inicial
npx prisma migrate dev --name init

# Ejecutar seed
npx prisma db seed
```

---

## 3. FRONTEND MÓVIL (React Native + Expo)

### 3.1 Inicializar proyecto
```bash
cd apps/mobile

# Crear con Expo
npx create-expo-app . --template

# O usar Expo CLI latest
npx expo@latest init --template
```

### 3.2 Archivo: apps/mobile/package.json
```json
{
  "name": "mobile",
  "version": "1.0.0",
  "description": "React Native App - Servicios",
  "main": "index.js",
  "scripts": {
    "dev": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios",
    "web": "expo start --web",
    "build:android": "eas build --platform android",
    "build:ios": "eas build --platform ios",
    "submit": "eas submit",
    "test": "jest",
    "lint": "eslint app/**/*.tsx",
    "format": "prettier --write app/**/*.tsx"
  },
  "dependencies": {
    "react": "18.2.0",
    "react-native": "0.73.0",
    "expo": "^50.0.0",
    "expo-location": "^16.5.0",
    "expo-camera": "^13.8.0",
    "expo-notifications": "^0.27.0",
    "expo-local-authentication": "^13.4.0",
    "react-native-maps": "^1.10.0",
    "@react-navigation/native": "^6.1.0",
    "@react-navigation/bottom-tabs": "^6.5.0",
    "@react-navigation/native-stack": "^6.9.0",
    "react-native-screens": "^3.27.0",
    "react-native-safe-area-context": "^4.7.0",
    "react-native-gesture-handler": "^2.14.0",
    "zustand": "^4.4.0",
    "axios": "^1.4.0",
    "socket.io-client": "^4.5.0",
    "nativewind": "^2.0.0",
    "tailwindcss": "^3.3.0",
    "react-hook-form": "^7.45.0",
    "react-native-svg": "^13.9.0",
    "formik": "^2.4.0",
    "yup": "^1.1.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.0",
    "@types/react-native": "^0.73.0",
    "@typescript-eslint/eslint-plugin": "^6.0.0",
    "typescript": "^5.0.0",
    "jest": "^29.0.0",
    "prettier": "^3.0.0",
    "eslint": "^8.0.0"
  }
}
```

### 3.3 Archivo: apps/mobile/app.json
```json
{
  "expo": {
    "name": "Servicios App",
    "slug": "servicios-app",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "dark",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#171717"
    },
    "assetBundlePatterns": [
      "**/*"
    ],
    "ios": {
      "supportsTabletMode": true,
      "bundleIdentifier": "com.servicios.app",
      "buildNumber": "1"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#171717"
      },
      "package": "com.servicios.app",
      "versionCode": 1,
      "permissions": [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "CAMERA",
        "READ_EXTERNAL_STORAGE",
        "WRITE_EXTERNAL_STORAGE",
        "RECORD_AUDIO",
        "POST_NOTIFICATIONS"
      ]
    },
    "web": {
      "favicon": "./assets/favicon.png"
    },
    "plugins": [
      [
        "expo-location",
        {
          "locationAlwaysAndWhenInUsePermission": "Allow $(PRODUCT_NAME) to use your location."
        }
      ],
      [
        "expo-camera",
        {
          "cameraPermission": "Allow $(PRODUCT_NAME) to access your camera."
        }
      ]
    ]
  }
}
```

### 3.4 Archivo: apps/mobile/tsconfig.json
```json
{
  "extends": "expo/tsconfig",
  "compilerOptions": {
    "jsx": "react-native",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "baseUrl": "./",
    "paths": {
      "@/*": ["app/*"]
    }
  }
}
```

### 3.5 Crear estructura de carpetas mobile
```bash
cd apps/mobile

mkdir -p app/{screens,components,navigation,store,services,hooks,theme,utils,types}

# Crear archivos base
cat > app/types/index.ts << 'EOF'
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'CLIENT' | 'FREELANCER' | 'CORPORATE';
  profilePhotoUrl?: string;
  latitude?: number;
  longitude?: number;
  creditBalance: number;
  reputationScore: number;
}

export interface ServiceTicket {
  id: string;
  clientId: string;
  title: string;
  description: string;
  category: string;
  latitude: number;
  longitude: number;
  locationAddress: string;
  budgetMin?: number;
  budgetMax?: number;
  videoUrl?: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  quotationCount: number;
  quotationLimit: number;
  createdAt: string;
}

export interface Quotation {
  id: string;
  ticketId: string;
  freelancerId: string;
  proposedPrice: number;
  estimatedDurationHours?: number;
  description?: string;
  status: 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
  createdAt: string;
  expiresAt: string;
}
EOF

cat > app/theme/colors.ts << 'EOF'
export const colors = {
  // Palette
  bgDark: '#171717',
  bgCard: '#212121',
  textPrimary: '#FFFFFF',
  textSecondary: '#BDBDBD',
  border: '#323232',
  
  // Accents
  primary: '#00D4FF',      // Cyan vibrante
  success: '#00E676',
  warning: '#FFB300',
  error: '#FF5252',
  
  // Transparencias
  overlay: 'rgba(0, 0, 0, 0.5)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};
EOF
```

---

## 4. BASE DE DATOS (PostgreSQL + PostGIS)

### 4.1 Docker Compose para desarrollo local
```yaml
# FILE: docker-compose.yml (raíz del proyecto)
version: '3.8'

services:
  # PostgreSQL + PostGIS
  postgres:
    image: postgis/postgis:15-3.3
    container_name: servicios-postgres
    environment:
      POSTGRES_USER: servicios_user
      POSTGRES_PASSWORD: servicios_password
      POSTGRES_DB: servicios_db
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U servicios_user"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Redis (para cache y socket.io)
  redis:
    image: redis:7-alpine
    container_name: servicios-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  # PgAdmin (admin panel)
  pgadmin:
    image: dpage/pgadmin4
    container_name: servicios-pgadmin
    environment:
      PGADMIN_DEFAULT_EMAIL: admin@example.com
      PGADMIN_DEFAULT_PASSWORD: admin
    ports:
      - "5050:80"
    depends_on:
      - postgres

  # LocalStack (simulador AWS local para S3)
  localstack:
    image: localstack/localstack:latest
    container_name: servicios-localstack
    environment:
      SERVICES: s3
      DEBUG: 1
      DATA_DIR: /tmp/localstack/data
      DOCKER_HOST: unix:///var/run/docker.sock
    ports:
      - "4566:4566"
    volumes:
      - localstack_data:/tmp/localstack

volumes:
  postgres_data:
  redis_data:
  localstack_data:

networks:
  default:
    name: servicios-network
```

### 4.2 Script para iniciar desarrollo
```bash
# FILE: start-dev.sh (raíz del proyecto)
#!/bin/bash

echo "🚀 Iniciando plataforma de servicios en desarrollo..."

# Iniciar contenedores
docker-compose up -d

# Esperar a que PostgreSQL esté listo
echo "⏳ Esperando PostgreSQL..."
sleep 10

# Migrar base de datos
cd apps/backend
pnpm prisma migrate dev --name init
pnpm prisma db seed

cd ../..

echo "✅ Base de datos lista!"
echo ""
echo "📊 Acceso a sistemas:"
echo "  - PostgreSQL: localhost:5432 (user: servicios_user, pass: servicios_password)"
echo "  - PgAdmin: http://localhost:5050"
echo "  - LocalStack: http://localhost:4566"
echo "  - Redis: localhost:6379"
echo ""
echo "🔧 Para iniciar desarrollo:"
echo "  pnpm dev (ejecuta backend y mobile en paralelo)"
echo ""

# Iniciar desarrollo
pnpm dev
```

### 4.3 Permisos
```bash
chmod +x start-dev.sh
```

---

## 5. CONFIGURAR VARIABLES DE ENTORNO

### 5.1 Copiar .env.example a .env
```bash
# Backend
cp apps/backend/.env.example apps/backend/.env

# Editar con valores locales
nano apps/backend/.env
```

### 5.2 Valores para desarrollo local
```env
DATABASE_URL="postgresql://servicios_user:servicios_password@localhost:5432/servicios_db"
JWT_SECRET="dev-secret-key-not-for-production"
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="test"
AWS_SECRET_ACCESS_KEY="test"
AWS_S3_BUCKET="servicios-media"
STRIPE_SECRET_KEY="sk_test_xxx"
GOOGLE_MAPS_API_KEY="AIzaSyDxxx"
REDIS_URL="redis://localhost:6379"
LOG_LEVEL="debug"
NODE_ENV="development"
PORT=3000
```

---

## 6. EJECUTAR EN DESARROLLO

### 6.1 Iniciar todo
```bash
# Desde raíz del proyecto
./start-dev.sh

# O manualmente:

# Terminal 1: Backend
cd apps/backend
pnpm dev

# Terminal 2: Mobile
cd apps/mobile
pnpm dev

# Terminal 3: Docker
docker-compose up

# Terminal 4: Prisma Studio (opcional, para inspeccionar BD)
cd apps/backend
npx prisma studio
```

### 6.2 Verificar servicios
```bash
# Health check
curl http://localhost:3000/health

# Swagger docs
open http://localhost:3000/api

# Prisma Studio
open http://localhost:5555

# PgAdmin
open http://localhost:5050
```

---

## 7. DEPENDENCIAS CRÍTICAS INSTALADAS

### Backend
- **@nestjs/***: Framework
- **@prisma/***: ORM
- **socket.io**: WebSockets
- **bcrypt**: Encriptación
- **jsonwebtoken**: JWT
- **stripe**: Pagos
- **aws-sdk**: Rekognition + S3

### Mobile
- **react-native**: Framework
- **expo**: Build tools
- **react-navigation**: Navegación
- **zustand**: State management
- **axios**: HTTP
- **socket.io-client**: WebSockets cliente
- **nativewind**: Tailwind para RN

### Database
- **PostgreSQL 15+**: DBMS
- **PostGIS 3.3+**: Geoespacial
- **Redis**: Cache

---

## 8. SCRIPTS ÚTILES

```bash
# Backend
pnpm -F backend prisma migrate dev       # Crear migración
pnpm -F backend prisma db seed            # Ejecutar seed
pnpm -F backend prisma studio             # Ver BD
pnpm -F backend test                      # Tests
pnpm -F backend build                     # Build producción

# Mobile
pnpm -F mobile build:android              # Build APK
pnpm -F mobile build:ios                  # Build IPA
pnpm -F mobile submit                     # Deploy a stores

# General
pnpm install                              # Instalar dependencias
pnpm -r build                             # Build todo
pnpm -r test                              # Test todo
pnpm -r lint                              # Lint todo
```

---

## 9. PRÓXIMOS PASOS

1. ✅ Monorepo configurado
2. ✅ Backend NestJS listo
3. ✅ Frontend Expo listo
4. ✅ BD PostgreSQL + PostGIS configurada
5. ⬜ Implementar módulo KYC
6. ⬜ Implementar Marketplace Inverso
7. ⬜ Implementar Chat en vivo
8. ⬜ Implementar transaccionalidad
9. ⬜ Configurar CI/CD
10. ⬜ Deploy a producción

---

