# Load Testing — InverAI

## Requisitos

- [k6](https://k6.io/docs/getting-started/installation/) (v0.50+)
- API corriendo localmente (puerto 4000)

## Scripts

```bash
# Login flow (usuarios concurrentes)
k6 run login-flow.js

# Chat conversation (crear conversación + mensajes)
k6 run chat-flow.js

# Task orchestration (crear tarea + ver estado)
k6 run task-flow.js

# Full mix (combina todos los flujos)
k6 run smoke-test.js
```

## Opciones

| Variable | Default | Descripción |
|----------|---------|-------------|
| `API_URL` | `http://localhost:4000/api/v1` | Base URL |
| `STAGES` | `5` | Usuarios virtuales |
| `DURATION` | `30s` | Duración del test |

Ejemplo:
```bash
API_URL=https://staging.inverai.com/api/v1 k6 run -e STAGES=20 -e DURATION=60s smoke-test.js
```
