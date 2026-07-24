# Runbook: Secreto detectado

**Severidad:** Critical
**Propietario:** Security
**Tiempo de respuesta:** 5 minutos

## Síntomas
- Alerta de Gitleaks en CI/CD: `gitleaks detect` reporta secrets en el código.
- Alerta de detección de secretos en logs: `secret_pattern` match en Pino/OpenTelemetry logs.
- PR bloqueado por `security:check` con hallazgo de secreto.
- Notificación del sistema de monitoreo: `"Secret detected in [source]"`.
- Hash de API key, token, o private key encontrado en contenido no autorizado.

## Diagnóstico
1. Identificar la fuente exacta del secreto:
   ```bash
   # Ejecutar Gitleaks contra el repo local
   gitleaks detect --source /path/to/repo --verbose

   # Si el secreto está en un PR específico:
   gitleaks detect --source . --log-opts="origin/main..HEAD"
   ```

2. Determinar el tipo de secreto expuesto:
   - **API key de provider** (OpenRouter, Supabase, etc.)
   - **GitHub private key** (RSA PRIVATE KEY)
   - **JWT secret**
   - **Credenciales de base de datos** (DATABASE_URL)
   - **Token de acceso personal**
   - **Clave de servicio de Supabase** (SUPABASE_SERVICE_ROLE_KEY)

3. Identificar el alcance de la exposición:
   ```bash
   # Buscar en logs del api-orchestrator
   docker logs inverai-api-orchestrator --tail 5000 2>&1 | grep -iE "<HASH_PARCIAL_DEL_SECRETO>"

   # Buscar en todas las conversaciones que contengan el patrón
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT id, role, LEFT(content, 200) FROM messages WHERE content LIKE '%<PATRON_PARCIAL>%';"

   # Buscar en artefactos y documentos
   docker exec inverai-postgres psql -U inverai -d inverai \
     -c "SELECT id, file_name, storage_key FROM artifacts WHERE storage_key LIKE '%<PATRON>%';"
   ```

4. Verificar si el secreto fue commiteado a Git:
   ```bash
   git log --all -p | grep -i "<HASH_PARCIAL_DEL_SECRETO>"
   ```

## Mitigación inmediata
1. Revocar el secreto INMEDIATAMENTE — no esperar:
   ```bash
   # API keys de provider: revocar desde el panel del proveedor
   # OpenRouter: https://openrouter.ai/keys → Revocar key afectada

   # Supabase: https://app.supabase.com/project/_/settings/api → Revocar service_role key

   # GitHub: Settings → Developer settings → Personal access tokens → Revocar
   ```

2. Rotar el secreto (generar uno nuevo):
   ```bash
   # Seguir runbook-10-key-rotation.md para el tipo de secreto específico
   ```

3. Si el secreto está en un PR abierto, cerrarlo inmediatamente:
   ```bash
   gh pr close <PR_NUMBER> --repo owner/repo \
     --comment "PR cerrado por seguridad: secreto detectado. Se abrirá nuevo PR tras rotación."
   ```

4. Eliminar la rama que contiene el secreto:
   ```bash
   git push origin --delete <BRANCH_NAME>
   ```

5. Si el secreto está en logs de Docker, rotar los logs:
   ```bash
   docker compose -f infra/docker/docker-compose.yml down
   # Limpiar logs
   rm -rf /var/lib/docker/containers/*/ *-json.log
   docker compose -f infra/docker/docker-compose.yml up -d
   ```

## Resolución
1. Eliminar el secreto de la fuente donde se detectó:

   **Si está en código fuente (archivo):**
   ```bash
   # Usar git filter-repo o BFG para eliminar del historial
   git filter-branch --force --index-filter \
     "git rm --cached --ignore-unmatch <ARCHIVO_CON_SECRETO>" \
     --prune-empty --tag-name-filter cat -- --all

   # O para un secreto específico en varios archivos:
   bfg --replace-text <(echo "API_KEY_REAL ==> API_KEY_PLACEHOLDER") .
   ```

   **Si está en una conversación o mensaje en BD:**
   ```sql
   -- Redactar el contenido del mensaje
   UPDATE messages
   SET content = regexp_replace(content, '<SECRETO>', '[REDACTED]', 'g')
   WHERE content LIKE '%<PATRON_PARCIAL>%';
   ```

   **Si está en un PR description:**
   ```bash
   gh pr edit <PR_NUMBER> --body "$(gh pr view <PR_NUMBER> --json body -q '.body' | sed 's/<SECRETO>/[REDACTED]/g')"
   ```

2. Redactar de logs (Pino logs en JSON):
   ```bash
   # Buscar y redactar en logs almacenados
   docker exec inverai-api-orchestrator sh -c \
     "find /app/logs -name '*.log' -exec sed -i 's/<SECRETO>/[REDACTED]/g' {} \;"
   ```

3. Si el secreto llegó a Git (incluso en commits antiguos), forzar push de la limpieza:
   ```bash
   git push origin --force --all
   git push origin --force --tags
   ```
   **ADVERTENCIA**: Coordinar con el equipo — esto reescribe el historial.

4. Actualizar `.env.example` para asegurar que no contiene valores reales:
   ```bash
   grep -r "sk-.*\|ghp_.*\|eyJ.*\|-----BEGIN" .env.example infra/database/.env.example apps/api-orchestrator/.env.example
   # Debe devolver vacío — si encuentra algo, reemplazar con placeholders.
   ```

5. Agregar el secreto a `.gitignore` si no estaba:
   ```bash
   echo ".env" >> .gitignore
   echo "*.pem" >> .gitignore
   ```

6. Documentar el incidente con fecha, secreto expuesto, fuente, acciones tomadas, y nuevo hash del secreto rotado.

## Verificación
1. Ejecutar Gitleaks nuevamente — debe pasar limpio:
   ```bash
   gitleaks detect --source . --verbose
   echo "Exit code: $?"  # Debe ser 0
   ```

2. Verificar que el secreto antiguo ya no funciona:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" https://api.openai.com/v1/models \
     -H "Authorization: Bearer <SECRETO_ANTIGUO>"
   # Debe devolver 401
   ```

3. Verificar que no hay referencias al secreto en la base de datos:
   ```sql
   SELECT 'messages' as source, COUNT(*) FROM messages WHERE content LIKE '%<PATRON>%'
   UNION ALL
   SELECT 'artifacts', COUNT(*) FROM artifacts WHERE storage_key LIKE '%<PATRON>%'
   UNION ALL
   SELECT 'documents', COUNT(*) FROM documents WHERE storage_key LIKE '%<PATRON>%'
   UNION ALL
   SELECT 'memories', COUNT(*) FROM memories WHERE content LIKE '%<PATRON>%';
   ```

4. Ejecutar el pipeline de security:
   ```bash
   pnpm security:check
   ```

## Prevención
- Instalar pre-commit hook de Gitleaks:
  ```bash
  # En .husky/pre-commit:
  gitleaks protect --staged --verbose
  ```
- Incluir `security:check` en CI para cada PR.
- Usar `.env.example` solo con placeholders — nunca valores reales.
- Implementar redacción automática de secrets en Pino logger (`apps/api-orchestrator/src/common/logger/pino-logger.service.ts`).
- Capacitar al equipo sobre NEVER commitear secrets, NEVER copiar a prompts.
- Mantener lista actualizada de patrones de secrets a detectar (Gitleaks config).
- Agregar regla en lint-staged para escanear archivos antes de commit.

## Escalamiento
- **5 min**: Revocar secreto inmediatamente. Si es clave de producción, notificar a Security Lead.
- **15 min**: Si el secreto aparece en logs de producción accesibles externamente, escalar a SRE.
- **30 min**: Si el secreto fue commiteado a un repositorio público, activar protocolo de breach.
- **60 min**: Si el secreto es una clave maestra (Supabase service_role, JWT secret), rotación total de todas las claves dependientes.
