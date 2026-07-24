# Runbook: Token GitHub revocado

**Severidad:** Critical
**Propietario:** Platform Engineering / Security
**Tiempo de respuesta:** 15 minutos

## Síntomas
- Errores 401 `Bad credentials` en operaciones de GitHub desde `agent-worker`.
- PR no se crea: `"Pull request creation failed: Bad credentials"`.
- Clone de repositorio falla: `"Failed to get GitHub credentials"`.
- El step 4 del agent-worker (`get short-lived GitHub token`) falla inmediatamente.
- Logs de `api-orchestrator`: `"GitHub API returned 401"`, `"token expires in less than 1 minute"`.
- Tasks quedan en estado `failed` con step 4 o 14.

## Diagnóstico
1. Verificar el estado de la GitHub App installation:
   ```bash
   # Revisar installations activas de la GitHub App
   curl -s https://api.github.com/app/installations \
     -H "Authorization: Bearer $(node -e "
       const jwt = require('jsonwebtoken');
       const key = process.env.GITHUB_APP_PRIVATE_KEY;
       const appId = process.env.GITHUB_APP_ID;
       console.log(jwt.sign({ iat: Math.floor(Date.now()/1000)-60, exp: Math.floor(Date.now()/1000)+600, iss: appId }, key, { algorithm: 'RS256' }));
     ")" \
     -H "Accept: application/vnd.github+json" | jq .
   ```
   Si devuelve `[]` o `401`, la App perdió acceso a la organización o el token está revocado.

2. Verificar la vigencia del private key de la GitHub App:
   ```bash
   # Ir a GitHub → Settings → Developer settings → GitHub Apps → [App Name]
   # Verificar que el private key no está caducado/revocado
   ```

3. Probar autenticación con el token actual:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" https://api.github.com/ \
     -H "Authorization: Bearer $GITHUB_TOKEN" \
     -H "Accept: application/vnd.github+json"
   ```
   Un 401 confirma token revocado.

4. Revisar logs de creación de installation token:
   ```bash
   docker logs inverai-api-orchestrator --tail 100 2>&1 | grep -iE "github.*401|token|installation|revoked|expired"
   ```

5. Verificar que la variable `GITHUB_APP_PRIVATE_KEY` no esté corrupta:
   ```bash
   docker exec inverai-api-orchestrator printenv GITHUB_APP_ID
   docker exec inverai-api-orchestrator printenv GITHUB_APP_PRIVATE_KEY | head -c 50
   ```

## Mitigación inmediata
1. Re-instalar la GitHub App en los repositorios afectados:
   - Ir a `https://github.com/settings/installations`
   - Seleccionar la InverAI App
   - Verificar que los repositorios necesarios están seleccionados
   - Si fue desinstalada, reinstalar desde la URL de instalación de la App

2. Generar un nuevo private key si el actual fue revocado:
   - En GitHub App settings → "Private keys" → "Generate a new private key"
   - Guardar el nuevo `.pem` de forma segura.

3. Actualizar el secret manager con la nueva private key:
   ```bash
   # Para entorno local: actualizar .env
   # GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"

   # Actualizar el secret en Docker (si se usa Docker secrets):
   docker compose -f infra/docker/docker-compose.yml down
   # Actualizar .env con la nueva clave
   docker compose -f infra/docker/docker-compose.yml up -d api-orchestrator
   ```

4. Verificar que el adaptador `GitHubPort` recibe la nueva clave:
   ```bash
   docker logs inverai-api-orchestrator --tail 50 2>&1 | grep -i "github.*init"
   ```

## Resolución
1. Rotar la private key de la GitHub App permanentemente:
   ```bash
   # 1. Generar nueva key en GitHub App settings (NO revocar la anterior aún)
   # 2. Agregar la nueva key al secret manager
   # 3. Actualizar la variable GITHUB_APP_PRIVATE_KEY en .env o Vault
   ```

2. Recargar la configuración sin downtime:
   ```bash
   docker compose -f infra/docker/docker-compose.yml up -d --force-recreate api-orchestrator
   ```

3. Verificar la nueva autenticación:
   ```bash
   curl -s http://localhost:4000/admin/system/health \
     -H "Authorization: Bearer $ADMIN_JWT" | jq '.github'
   ```

4. Revocar la private key anterior SOLO después de confirmar que la nueva funciona:
   - En GitHub App settings → "Private keys" → "Revoke" en la key antigua.

5. Si la GitHub App fue desinstalada de la organización, actualizar `repositories.is_authorized = false` en la base de datos:
   ```sql
   UPDATE repositories SET is_authorized = false WHERE is_authorized = true;
   ```
   Solicitar al admin de la organización que reinstale la App y luego reactivar:
   ```sql
   UPDATE repositories SET is_authorized = true WHERE id IN (<REPOS_AUTORIZADOS>);
   ```

## Verificación
1. Probar una operación básica de GitHub:
   ```bash
   curl -X GET http://localhost:4000/repositories \
     -H "Authorization: Bearer $ADMIN_JWT"
   ```
   Debe devolver la lista de repositorios autorizados.

2. Crear una tarea de prueba que ejecute el step 4 (token acquisition):
   ```bash
   curl -X POST http://localhost:4000/tasks/test-github \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $ADMIN_JWT" \
     -d '{
       "type": "verification",
       "projectId": "<PROJECT_ID>",
       "repositoryId": "<REPO_ID>",
       "description": "Verify GitHub token after rotation"
     }' | jq .
   ```

3. Verificar que el step 4 del flow-status muestra `completed`:
   ```bash
   curl -s http://localhost:4000/tasks/<TASK_ID>/flow-status \
     -H "Authorization: Bearer $ADMIN_JWT" | jq '.auditTrail[] | select(.action | contains("step_4"))'
   ```

## Prevención
- Monitorear fecha de expiración del private key (GitHub Apps no expiran por defecto, pero el key puede ser revocado manualmente).
- Configurar alerta en `GET /health/components` cuando el componente `github` pase a estado `unavailable`.
- Implementar rotación proactiva de private keys cada 180 días según runbook-10.
- Mantener una GitHub App de respaldo (backup) con acceso mínimo para emergencias.
- No hardcodear el `GITHUB_APP_PRIVATE_KEY` en código ni configuraciones versionadas.
- Mantener documentado el procedimiento de reinstalación de la App en `docs/operations/github-app-setup.md`.

## Escalamiento
- **15 min**: Si la reinstalación no resuelve, escalar a Security / Platform Engineering.
- **30 min**: Si el acceso a GitHub sigue denegado, contactar al admin de la organización GitHub.
- **60 min**: Si no se puede restaurar acceso GitHub, declarar incidente mayor y pausar todas las tareas que requieran GitHub.
