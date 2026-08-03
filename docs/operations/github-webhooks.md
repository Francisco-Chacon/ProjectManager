# InverAI GitHub App — Webhook Configuration

## Endpoint

```
POST /api/v1/webhooks/github
```

## Events suscriptos

| Evento | Acción | Propósito |
|--------|--------|-----------|
| `push` | — | Detectar nuevos commits, invalidar caché MCP |
| `pull_request` | `opened`, `synchronize` | Notificar PR creado por agente |
| `pull_request_review` | `submitted`, `changes_requested` | Detectar aprobación/cambios solicitados |
| `check_run` | `completed` | Verificar status checks en PRs de agentes |
| `issues` | `opened`, `closed` | Tracking de issues vinculados a tareas |
| `issue_comment` | `created` | Detectar comandos de usuario en issues |
| `create` | — | Detectar creación de branches |
| `delete` | — | Cleanup después de merge de rama de agente |

## Webhook secret

Configurar `GITHUB_WEBHOOK_SECRET` en `.env.prod` y en la GitHub App.
El backend valida la firma `X-Hub-Signature-256` antes de procesar.

## Verificación

```bash
# Probar que el webhook responde correctamente
curl -X POST https://api.inverai.example.com/api/v1/webhooks/github \
  -H "Content-Type: application/json" \
  -H "X-GitHub-Event: ping" \
  -d '{"zen": "testing"}'
```
