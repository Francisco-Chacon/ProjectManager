# Runbook: Rotación de claves

**Severidad:** High
**Propietario:** Security / Platform Engineering
**Tiempo de respuesta:** 30 minutos (planificada, no emergencia)
**Periodicidad:** Cada 90 días (API keys), 180 días (GitHub private key), tras incidente de seguridad

## Claves que requieren rotación periódica

| Clave | Tipo | Periodicidad | Impacto de rotación |
|-------|------|-------------|---------------------|
| `OPENROUTER_API_KEY` | API key | 90 días | Tareas con IA se detienen si no se hace en parallel |
| `GITHUB_APP_PRIVATE_KEY` | RSA Private Key | 180 días | Operaciones GitHub fallan sin dual-key |
| `JWT_SECRET` | Secret string | 90 días | Todas las sesiones se invalidan |
| `SUPABASE_SERVICE_ROLE_KEY` | API key | 90 días | Auth/RBAC se degrada |
| `SUPABASE_ANON_KEY` | API key | 90 días | Frontend no puede autenticar |
| `ENCRYPTION_KEY` | AES-256 key | 180 días | Datos encriptados ilegibles sin dual-key |
| `MINIO_ROOT_PASSWORD` | Password | 180 días | Storage inaccesible |

## Procedimiento general: rotación sin downtime (dual key period)

### Fase 1: Preparación (día -1)
1. Generar la nueva clave en el sistema correspondiente:
   ```bash
   # Ejemplo: nueva API key de OpenRouter
   # Ir a https://openrouter.ai/keys → Create new key → "inverai-YYYYMMDD"

   # Ejemplo: nueva GitHub App private key
   # Ir a https://github.com/settings/apps/[app-name] → Private keys → Generate
   ```

2. Guardar la nueva clave en un gestor seguro (Vault, 1Password, Bitwarden):
   ```bash
   vault kv put secret/inverai/openrouter-api-key value="sk-or-v2-..."
   ```

3. Documentar en el registro de rotaciones:
   ```markdown
   | Clave | Fecha rotación | Nueva huella (primeros 8 chars) | Responsable |
   |-------|---------------|----------------------------------|-------------|
   | OPENROUTER_API_KEY | 2026-07-21 | sk-or-v2 | invering03 |
   ```

### Fase 2: Configurar en parallel (dual key period)

#### A. Rotación de API key de Provider (OpenRouter, OpenAI, etc.)
```bash
# 1. Agregar nueva key al .env (manteniendo la antigua)
# .env:
# OPENROUTER_API_KEY=nueva_key
# OPENROUTER_API_KEY_OLD=vieja_key  # Temporal

# 2. Actualizar en Docker sin reiniciar (si el adaptador soporta hot reload)
curl -X POST http://localhost:4000/admin/providers \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{
    "name": "openrouter",
    "baseUrl": "https://openrouter.ai/api/v1",
    "config": {
      "apiKey": "nueva_key",
      "fallbackApiKey": "vieja_key"
    }
  }'

# 3. Verificar que el provider funciona con la nueva key
curl -X POST http://localhost:4000/admin/providers/test \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"providerId": "openrouter"}'
```

#### B. Rotación de GitHub App Private Key
```bash
# 1. Generar nueva private key en GitHub App settings (NO revocar la anterior)
#    → Esto da un período de dual-key automático (GitHub acepta ambas)

# 2. Actualizar el secret manager con la nueva key
# Vault:
vault kv patch secret/inverai/github-app \
  private_key=@nueva_clave.pem \
  private_key_old=@vieja_clave.pem

# .env local:
# GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...nueva...\n-----END RSA PRIVATE KEY-----"

# 3. Reiniciar api-orchestrator con la nueva key
docker compose -f infra/docker/docker-compose.yml up -d --force-recreate api-orchestrator

# 4. Verificar que GitHub operations funcionan
curl -s http://localhost:4000/repositories \
  -H "Authorization: Bearer $ADMIN_JWT" | jq 'length'
```

#### C. Rotación de JWT Secret
```bash
# 1. Generar nuevo secreto
NEW_JWT_SECRET=$(openssl rand -base64 64)
echo $NEW_JWT_SECRET

# 2. Agregar al .env (dual secret — el backend valida ambos temporalmente)
# .env:
# JWT_SECRET=nuevo_secreto
# JWT_SECRET_PREVIOUS=viejo_secreto  # Aceptado por 24h

# 3. Reiniciar api-orchestrator
docker compose -f infra/docker/docker-compose.yml up -d --force-recreate api-orchestrator

# 4. Los tokens existentes firmados con JWT_SECRET_PREVIOUS seguirán siendo válidos 24h
#    Después de 24h, solo JWT_SECRET es aceptado.
```

#### D. Rotación de Supabase Service Role Key
```bash
# 1. Generar nueva key en Supabase Dashboard
#    → Project Settings → API → Generate new service_role key

# 2. Actualizar .env
# SUPABASE_SERVICE_ROLE_KEY=nueva_key

# 3. Reiniciar api-orchestrator
docker compose -f infra/docker/docker-compose.yml up -d --force-recreate api-orchestrator

# 4. Verificar que auth funciona
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@inverai.local","password":"..."}'
```

#### E. Rotación de Encryption Key
```bash
# 1. Generar nueva key (AES-256)
NEW_KEY=$(openssl rand -base64 32)
echo $NEW_KEY

# 2. Configurar en el gestor de secretos con soporte para múltiples keys
vault kv patch secret/inverai/encryption \
  current_key="$NEW_KEY" \
  previous_keys='["'$OLD_KEY'"]'

# 3. El servicio de encriptación debe:
#    - Desencriptar con previous_keys (datos existentes)
#    - Encriptar nuevos datos con current_key
#    - Programar re-encriptación de datos antiguos como batch job

# 4. Disparar re-encriptación de datos sensibles
curl -X POST http://localhost:4000/admin/system/reencrypt \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"targetKey": "current"}'
```

### Fase 3: Verificación
1. Verificar que cada servicio funciona con la nueva clave:
   ```bash
   # Health check completo
   curl -s http://localhost:4000/health/components | jq '.components[] | select(.status != "healthy")'
   # No debe mostrar componentes unhealthy

   # Verificar conectividad con providers
   curl -s http://localhost:4000/health/degradations
   # Debe devolver total: 0
   ```

2. Ejecutar smoke tests:
   ```bash
   pnpm test:e2e -- --testPathPattern="smoke|health"
   ```

3. Verificar que las operaciones críticas funcionan:
   - Login/logout → OK
   - Crear task → OK
   - GitHub token acquisition → OK
   - Provider model call → OK
   - File upload/download → OK

### Fase 4: Revocar clave antigua
```bash
# SOLO después de verificar que todo funciona con la nueva clave (24-48h de dual-key)

# Revocar API key antigua en el proveedor:
# OpenRouter: https://openrouter.ai/keys → Revocar key vieja
# GitHub: App settings → Private keys → Revocar key vieja (ícono de trash)

# Eliminar variables viejas de .env
# Remover: OPENROUTER_API_KEY_OLD, JWT_SECRET_PREVIOUS, etc.

# Reiniciar servicios
docker compose -f infra/docker/docker-compose.yml up -d --force-recreate api-orchestrator
```

### Fase 5: Documentar
1. Actualizar el registro de rotaciones en `docs/operations/key-rotation-log.md`.
2. Actualizar `.env.example` con nombres de variables actualizados (no valores).
3. Comunicar al equipo la rotación realizada (canal #platform-ops).
4. Si alguna integración externa usa las claves (CI/CD, monitoreo), actualizar esas configuraciones.

## Procedimiento de emergencia (sin dual key)
Si una clave fue comprometida o revocada unilateralmente (ej: GitHub revocó el private key sin previo aviso):

1. Generar nueva clave inmediatamente.
2. Actualizar `.env` y reiniciar servicios:
   ```bash
   docker compose -f infra/docker/docker-compose.yml up -d --force-recreate
   ```
3. Invalidar todas las sesiones activas (si es JWT_SECRET):
   ```bash
   docker exec inverai-redis redis-cli --scan --pattern "session:*" | xargs docker exec -i inverai-redis redis-cli DEL
   ```
4. Notificar a usuarios que deberán re-autenticarse.
5. Seguir runbook-07-secret-detected.md si fue un compromiso.

## Verificación post-rotación
1. Todos los health checks en verde:
   ```bash
   curl -s http://localhost:4000/health/components | jq '.healthy, .degraded, .unavailable'
   # healthy: N, degraded: 0, unavailable: 0
   ```

2. No hay errores de autenticación en logs:
   ```bash
   docker logs inverai-api-orchestrator --tail 100 2>&1 | grep -iE "unauthorized|401|forbidden|revoked"
   ```
   Debe devolver vacío.

3. Las tareas se ejecutan normalmente:
   ```bash
   curl -s http://localhost:4000/tasks \
     -H "Authorization: Bearer $ADMIN_JWT" | jq '[.[].status] | group_by(.) | map({status: .[0], count: length})'
   ```

## Prevención
- Agendar rotaciones en calendario (recurrencia trimestral).
- Implementar health check que verifique fecha de última rotación de cada clave.
- Mantener este runbook actualizado con nuevas claves que se agreguen al sistema.
- Automatizar la rotación donde sea posible (APIs que soportan key rotation automática).

## Escalamiento
- Si la rotación causa outage: seguir el runbook correspondiente (01-provider-down, 04-github-token-revoked, etc.).
- Si la rotación de JWT_SECRET causa invalidación masiva de sesiones: notificar a todos los usuarios.
- Si una clave no puede ser rotada (limitación del proveedor): escalar a Security Lead y abrir ADR.
