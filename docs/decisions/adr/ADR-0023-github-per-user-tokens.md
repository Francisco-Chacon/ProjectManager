# ADR-0023: Autenticación GitHub por Usuario (PAT) + Organización (App)

## Contexto

La integración GitHub actual requiere un GitHub App instalado a nivel organización. Para ello el usuario de GitHub debe ser **owner/admin** de la organización destino, lo cual:
- No siempre es viable (equipos donde el dev no es admin)
- Impone un modelo `top-down` donde la plataforma actúa como un solo actor

## Problema

Necesitamos que los desarrolladores puedan conectar sus propias cuentas GitHub mediante Personal Access Tokens (PAT) y que la plataforma use **el token del usuario que ejecuta cada tarea** para operar sobre los repositorios que ese usuario ya tiene autorizados en GitHub.

Esto permite:
- Que cualquier dev use la plataforma sin ser admin de GitHub
- Que cada operación GitHub respete los permisos reales del usuario
- Coexistencia con el modelo GitHub App para organizaciones que sí lo tengan

## Decisión

### Implementar dos modos de autenticación GitHub

| Modo | Autenticación | Alcance | Configuración |
|---|---|---|---|
| **Organización** (existente) | GitHub App → Installation Token | Repos de la org | Admin > Ajustes |
| **Usuario** (nuevo) | Personal Access Token (PAT) | Repos del usuario | Admin > Provider Keys |

### Flujo por usuario

1. El dev genera un PAT en GitHub (fine-grained, solo repos autorizados)
2. Guarda el token en `user_provider_keys`
3. Un admin asigna repositorios al usuario en `user_repositories`
4. Al ejecutar tareas, el `github-adapter` resuelve el token del usuario asignado
5. Si el usuario no tiene token, se usa el GitHub App de la organización (fallback)

### Cambios en el modelo de datos

El modelo `user_provider_keys` ya existe con:
- `user_id` → FK a users
- `provider` → "github"
- `key` → PAT encriptado

El modelo `user_repositories` ya existe con:
- `user_id` → FK a users
- `repository_id` → FK a repositories

No se requieren cambios de schema.

### Cambios en el `github-adapter`

1. `GitHubAppService` → extraer interfaz `GitHubTokenResolver`
2. Nueva implementación `UserTokenResolver` que prioriza token de usuario
3. `OctokitAdapter` acepta token dinámico por operación

### Seguridad

- Los PATs se almacenan **encriptados** en `user_provider_keys` (columna `key`)
- Cada operación GitHub usa el token de **menor privilegio** disponible
- Si el PAT expira o se revoca, la operación falla con error claro
- Validación del scope del token antes de aceptarlo (mínimo: `repo`)

## Consecuencias

- **Positivo**: cualquier dev puede usar la plataforma sin ser admin de GitHub
- **Positivo**: los permisos reales de GitHub se respetan por operación
- **Negativo**: cada dev debe generar y mantener su PAT
- **Negativo**: los PATs expiran (fine-grained: máx 1 año, classic: configurable)

## Alternativas consideradas

1. **OAuth App** — requiere callback URL pública, más complejo
2. **Solo GitHub App** — bloquea a devs sin permisos de admin
3. **Solo PATs** — pierde la capacidad de instalación automatizada a nivel org

## Migración

- El modo GitHub App sigue funcionando sin cambios
- El modo PAT se activa cuando un usuario guarda su token
- No se requiere migración de datos

## Rollback

- Deshabilitar la resolución por usuario en `GitHubTokenResolver`
- Volver a usar solo el GitHub App de organización
