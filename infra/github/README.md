# InverAI GitHub App — Permissions & Setup Guide

## Permisos solicitados (mínimo privilegio)

| Permiso | Nivel | Justificación |
|---------|-------|---------------|
| Actions | read | Leer status de workflows |
| Checks | write | Crear check runs en commits de agentes |
| Contents | write | Crear branches, commits, pushear a ramas de trabajo |
| Issues | write | Crear/comentar issues vinculados a tareas |
| Metadata | read | Leer información del repositorio |
| Pull requests | write | Crear y comentar PRs |
| Statuses | read | Leer status de checks externos |

## Prohibido por política

| Permiso | Razón |
|---------|-------|
| Administration | No administrar repositorios |
| Members | No administrar miembros |
| Secrets | No acceder a secretos del repositorio |
| Pages | No modificar GitHub Pages |

## Setup

### 1. Crear la GitHub App

1. Ir a Settings → Developer settings → GitHub Apps → New GitHub App
2. Usar `infra/github/manifest.yml` o llenar manualmente:
   - **Name**: `InverAI`
   - **Homepage URL**: `https://inverai.example.com`
   - **Webhook URL**: `https://api.inverai.example.com/api/v1/webhooks/github`
   - **Webhook secret**: (generar uno, guardar en `GITHUB_WEBHOOK_SECRET`)
3. Marcar los permisos de la tabla de arriba
4. Suscribirse a los eventos de la tabla de webhooks
5. **Solo en esta cuenta o organización**
6. Generar **App ID** y **private key**

### 2. Configurar variables de entorno

```env
GITHUB_APP_ID=123456
GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"
GITHUB_APP_CLIENT_ID=Iv1.xxxxxxx
GITHUB_APP_CLIENT_SECRET=xxxxxxx
GITHUB_WEBHOOK_SECRET=xxxxxxx
```

### 3. Verificar instalación

```bash
curl -X GET https://api.inverai.example.com/api/v1/admin/github/check \
  -H "Authorization: Bearer <admin-token>"
```

### 4. Branch protection (recomendado)

En cada repositorio autorizado, configurar:
- ✅ Requerir pull request antes de merge
- ✅ Requerir status checks
- ✅ Requerir revisiones (al menos 1)
- ✅ Requerir CODEOWNERS
- ❌ Permitir que el agente haga bypass

### 5. Rotación de keys

Rotar `GITHUB_APP_PRIVATE_KEY` cada 90 días.
Seguir `docs/operations/runbooks/runbook-10-key-rotation.md`.
