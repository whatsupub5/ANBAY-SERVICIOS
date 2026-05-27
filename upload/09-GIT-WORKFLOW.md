# 🌳 GIT WORKFLOW & CODE STANDARDS

**Para:** Todos los developers  
**Duración:** 15 minutos  
**Objetivo:** Mantener código limpio y organizado

---

## GIT SETUP INICIAL

```bash
# Configurar git localmente
git config --global user.name "Tu Nombre"
git config --global user.email "tu.email@example.com"

# Verificar
git config --global --list | grep user
```

---

## ESTRUCTURA DE RAMAS

```
main (producción)
└── develop (integración)
    └── feature/descripcion-modulo (desarrollo)
    └── bugfix/descripcion-bug (fixes)
    └── hotfix/descripcion-urgente (urgentes)
```

### Tipos de Ramas

| Rama | Cuando | Ejemplo |
|------|--------|---------|
| `feature/*` | Nueva funcionalidad | `feature/kyc-verification` |
| `bugfix/*` | Bug en desarrollo | `bugfix/websocket-timeout` |
| `hotfix/*` | Bug urgente en producción | `hotfix/payment-critical` |
| `docs/*` | Documentación | `docs/api-endpoints` |
| `refactor/*` | Refactorización | `refactor/optimize-postgis-queries` |

---

## WORKFLOW DIARIO

### 1. Crear Feature Branch

```bash
# Actualizar develop
git checkout develop
git pull origin develop

# Crear feature branch
git checkout -b feature/mi-funcionalidad

# Verificar que estás en la rama correcta
git branch -a
# * feature/mi-funcionalidad (con asterisco = rama actual)
```

### 2. Desarrollar

```bash
# Hacer cambios
# ... editar archivos ...

# Ver qué cambió
git status
git diff

# Agregar cambios
git add .  # agregar todo
# o
git add src/modules/tickets/  # agregar carpeta específica

# Commit (ver formato más abajo)
git commit -m "feat: crear endpoint POST /tickets"

# Hacer más cambios
git add .
git commit -m "fix: validar KYC antes de crear ticket"

# Ver historial
git log --oneline -10
```

### 3. Push y Pull Request

```bash
# Push a remote
git push origin feature/mi-funcionalidad

# Crear Pull Request en GitHub/GitLab
# (Click en botón "Create Pull Request")
```

### 4. Code Review

```bash
# Esperar feedback
# Si piden cambios:

git add .
git commit -m "refactor: mejorar nombres de variables"
git push origin feature/mi-funcionalidad

# Los cambios se agregarán automáticamente al PR
```

### 5. Merge

```bash
# Una vez aprobado, GitHub/GitLab hace merge automático
# O manualmente:

git checkout develop
git pull origin develop
git merge feature/mi-funcionalidad
git push origin develop

# Eliminar rama local
git branch -d feature/mi-funcionalidad

# Eliminar rama remota
git push origin --delete feature/mi-funcionalidad
```

---

## CONVENCIONES DE COMMIT

### Formato: `<tipo>: <descripción>`

```
feat: agregar validación KYC
fix: corregir timeout en WebSocket
docs: actualizar README
style: formatear código
refactor: optimizar queries PostGIS
test: agregar tests de transacciones
chore: actualizar dependencias
```

### Ejemplos Correctos ✅

```bash
git commit -m "feat: implementar endpoint POST /tickets"
git commit -m "fix: validar que cliente tiene KYC antes de crear ticket"
git commit -m "refactor: separar lógica de geolocalización en servicio"
git commit -m "docs: agregar ejemplos de uso de PostGIS"
git commit -m "test: agregar tests para descuento de créditos"
git commit -m "style: formatear código con prettier"
```

### Ejemplos Incorrectos ❌

```bash
git commit -m "arreglar stuff"  # Demasiado vago
git commit -m "WIP"              # No descriptivo
git commit -m "update"           # No específico
git commit -m "Feat: agregar"    # Mayúscula inicial (no)
```

### Commits Multilinea (Para cambios complejos)

```bash
git commit -m "feat: implementar marketplace inverso

- Crear endpoint POST /tickets
- Implementar PostGIS para geolocalización
- Emitir WebSocket a técnicos cercanos
- Limitar cotizaciones a máximo 5

Closes #123"
```

---

## PULL REQUEST TEMPLATE

Crear archivo: `.github/pull_request_template.md`

```markdown
## Descripción
Breve descripción de qué hace este PR

## Tipo de cambio
- [ ] Feature (nueva funcionalidad)
- [ ] Bugfix (corrección de bug)
- [ ] Refactoring (mejora de código)
- [ ] Documentation (documentación)

## Issue relacionado
Closes #123

## Cambios principales
- Punto 1
- Punto 2
- Punto 3

## Testing realizado
- [ ] Tests unitarios pasando
- [ ] Tests de integración pasando
- [ ] Tests manuales completados

## Checklist
- [ ] Mi código sigue las convenciones del proyecto
- [ ] He actualizado la documentación
- [ ] He agregado tests para mis cambios
- [ ] Los tests existentes siguen pasando
- [ ] Mi código no introduce warnings de linting
```

---

## CODE REVIEW CHECKLIST

### Para el Revisor

```
□ Funcionalidad
  □ ¿El código hace lo que promete?
  □ ¿Hay edge cases sin manejar?
  □ ¿Las validaciones son suficientes?

□ Calidad
  □ ¿El código es legible?
  □ ¿Sigue convenciones del proyecto?
  □ ¿Hay duplicación de código?

□ Performance
  □ ¿Hay queries N+1?
  □ ¿Las queries PostGIS son eficientes?
  □ ¿Hay memory leaks?

□ Seguridad
  □ ¿Se valida entrada de usuario?
  □ ¿Hay inyección SQL? (No, Prisma lo previene)
  □ ¿Se encriptan datos sensibles?

□ Testing
  □ ¿Hay tests?
  □ ¿Los tests cubren casos principales?
  □ ¿Los tests pasan?

□ Documentación
  □ ¿El código tiene comentarios donde es necesario?
  □ ¿Se actualizó el README?
  □ ¿Los endpoints están documentados?
```

### Feedback Constructivo

```
❌ MAL:
"Esto está mal. Refactoriza."

✅ BIEN:
"Sugiero separar esta lógica en un servicio separado
para evitar duplicación y mejorar testabilidad.
Ver ejemplo: src/services/geolocation.service.ts"
```

---

## BUENAS PRÁCTICAS

### 1. Keep Commits Small

```bash
# ❌ MAL: Cambio gigante
git commit -m "feat: implementar todo el módulo de transacciones"

# ✅ BIEN: Commits pequeños y lógicos
git commit -m "feat: crear modelo de Transaction en BD"
git commit -m "feat: implementar endpoint POST /transactions"
git commit -m "feat: crear servicio de escrow"
git commit -m "test: agregar tests de transacciones"
```

### 2. Rebase Antes de Push

```bash
# Antes de push, sincronizar con develop
git fetch origin
git rebase origin/develop

# Si hay conflictos:
# 1. Resolver archivos
# 2. git add .
# 3. git rebase --continue

# Force push (solo en tu rama)
git push origin feature/mi-rama --force-with-lease
```

### 3. Review Tu Propio Código Primero

```bash
# Ver qué va a hacer commit
git diff --cached

# Ver cambios no staged
git diff

# Revisar commits antes de push
git log origin/develop..HEAD
```

### 4. Escribir Mensajes Descriptivos

```bash
# ❌ NO:
git commit -m "fix bugs"

# ✅ SÍ:
git commit -m "fix: validar que ticket está OPEN antes de aceptar cotización

- Evita aceptar cotizaciones de tickets cerrados
- Retorna 400 Bad Request con mensaje claro
- Agrega test para validar comportamiento"
```

---

## RESOLUCIÓN DE CONFLICTOS

```bash
# Cuando haces merge y hay conflictos
git merge feature/otra-rama
# CONFLICT (content merge): Merge conflict in src/file.ts

# Ver archivos con conflicto
git status

# Abrir archivo y resolver manualmente
# Marcas de conflicto:
# <<<<<<< HEAD
# tu código
# =======
# código de la otra rama
# >>>>>>> feature/otra-rama

# Después de resolver:
git add .
git commit -m "merge: resolver conflictos con feature/otra-rama"
git push origin develop
```

---

## MANEJO DE ERRORES COMUNES

### 1. Commit en rama equivocada

```bash
# ¡Hiciste commit en develop! Recupera
git reset HEAD~1  # Deshace commit, mantiene cambios
git checkout -b feature/mi-rama
git commit -m "feat: ..."
git push origin feature/mi-rama
```

### 2. Commit sin push

```bash
# ¿Olvidaste hacer push?
git log --oneline -3  # Ver commits locales
git push origin feature/mi-rama
```

### 3. Mensaje de commit incorrecto

```bash
# Corregir último commit (antes de push)
git commit --amend -m "feat: mensaje correcto"

# Ya lo hiciste push?
# No intentes arreglarlo, solo haz nuevo commit:
git commit -m "fix: mensaje anterior fue incorrecto"
```

### 4. Eliminar rama accidentalmente

```bash
# ¿Eliminaste una rama local?
git reflog  # Ver historial de cambios
git checkout -b feature/mi-rama <hash>
```

---

## HERRAMIENTAS ÚTILES

### VS Code Extensions

```
GitLens (code --install-extension eamodio.gitlens)
Git Graph (code --install-extension mhutchie.git-graph)
```

### Comandos Útiles

```bash
# Ver rama actual
git branch

# Ver todas las ramas (local + remote)
git branch -a

# Cambiar de rama
git checkout feature/mi-rama

# Ver último commit
git log -1 --stat

# Ver cambios no commiteados
git diff

# Ver histórico con gráfico
git log --oneline --graph --all

# Limpiar ramas locales que fueron eliminadas
git fetch --prune

# Stash (guardar cambios temporalmente)
git stash
git stash pop

# Cherry-pick (aplicar commit específico)
git cherry-pick <hash>
```

---

## INTEGRACIÓN CONTINUA (CI/CD)

Los siguientes checks corren automáticamente en cada PR:

```
✅ Build (npm run build)
✅ Lint (npm run lint)
✅ Type Check (tsc --noEmit)
✅ Tests (npm test)
✅ Coverage (>85%)
✅ Security Scan (semgrep)
```

Si alguno falla:
1. Ver logs en GitHub Actions
2. Arreglar localmente
3. Commit + Push
4. Re-run checks

```bash
# Ver configuración CI/CD
cat .github/workflows/ci.yml
```

---

## DEPLOY A PRODUCCIÓN

```bash
# 1. Mergear a develop (ya hecho con PR)
# 2. Todo en develop es deployable (tested)
# 3. Mergear develop → main (ceremonial)

git checkout main
git pull origin main
git merge --no-ff develop
git push origin main

# 3. GitHub Actions automáticamente:
#    - Deploy a producción
#    - Ejecuta migraciones BD
#    - Reinicia backend
#    - Notifica al team

# Ver deployment status
# GitHub → Actions → Ver logs
```

---

## CONVENCIONES DE CARPETAS Y ARCHIVOS

```
✅ Nombres en minúsculas:
src/modules/tickets/

✅ Archivos con punto:
user.service.ts
kyc.controller.ts
quotation.dto.ts

✅ Nombres descriptivos:
❌ service.ts
✅ tickets.service.ts

✅ Índices lógicos:
src/modules/auth/
├── dtos/
├── entities/
├── guards/
└── auth.service.ts
```

---

## PROTECCIÓN DE RAMAS

En GitHub/GitLab, configurar:

```
branch: main
├── Requiere code review (1 reviewer mínimo)
├── Dismisses stale reviews
├── Requiere status checks pasando (CI/CD)
├── Requiere branch actualizado

branch: develop
├── Requiere code review (1 reviewer)
├── Requiere tests pasando
└── Auto-delete head branches
```

---

## RESUMEN: WORKFLOW TÍPICO

```bash
# Día 1: Empezar una feature
git checkout develop && git pull
git checkout -b feature/kyc-verification

# Desarrollar
# ... horas de código ...
git add .
git commit -m "feat: implementar KYC con OCR y Liveness"
git push origin feature/kyc-verification

# Crear PR en GitHub
# (esperar review)

# Día 2: Feedback
# Hacer cambios según código review
git add .
git commit -m "refactor: mejorar manejo de errores en KYC"
git push origin feature/kyc-verification

# Día 3: Aprobado
# GitHub mergea automáticamente a develop
# Tu feature está en develop
# Limp up local:
git checkout develop
git pull origin develop
git branch -d feature/kyc-verification
```

---

## RECURSOS

- [Conventional Commits](https://www.conventionalcommits.org)
- [Git Best Practices](https://git-scm.com/book/en/v2)
- [GitHub Flow](https://guides.github.com/introduction/flow/)
- [Git Workflow Cheatsheet](https://www.atlassian.com/git/tutorials/comparing-workflows)

---

¿Preguntas sobre Git? → Pregunta al Tech Lead 🙋

