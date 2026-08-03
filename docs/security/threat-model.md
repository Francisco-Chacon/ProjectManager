# Modelo de Amenazas — InverAI (STRIDE)

## Spoofing (Suplantación)

| Amenaza | Mitigación |
|---------|-----------|
| JWT falsificado | HMAC-SHA256 con JWT_SECRET, verificación en AuthGuard |
| Token reutilizado tras cambio de contraseña | `tokenVersion` en JWT, incrementado en cada cambio, verificado contra DB en AuthGuard y AuthController |
| Sesión secuestrada | JWT expira en 1h, tokenVersion invalida anteriores |
| Contraseña débil/temporal | PasswordValidator con política configurable, expiración 24h, cambio obligatorio en primer login |

## Tampering (Alteración)

| Amenaza | Mitigación |
|---------|-----------|
| Modificación de datos de otra organización | RLS en PostgreSQL con `organization_id` |
| Inyección SQL | Prisma ORM con parámetros, consultas tipadas |
| XSS en emails | `escape-html` en templates HTML de email |
| Modificación de request | DTOs con class-validator, validación Zod compartida |

## Repudiation (No Repudio)

| Amenaza | Mitigación |
|---------|-----------|
| Usuario niega haber invitado a otro | AuditEvent con action `user.invited`, userId, ipAddress, timestamp |
| Usuario niega cambio de contraseña | AuditEvent con action `user.password_changed` |
| Usuario niega haber creado recurso | AuditEvent con action, resourceType, resourceId, correlationId |
| Worker niega haber ejecutado tarea | AgentRun, ToolCall con timestamps y resultados |

## Information Disclosure (Divulgación)

| Amenaza | Mitigación |
|---------|-----------|
| Acceso a datos de otra organización | RLS, Prisma queries filtradas por organizationId |
| Exposición de API keys en frontend | Secretos solo en backend, tokens de corta duración |
| Exposición en logs | Pino con serializadores que redactan campos sensibles |
| Exposición en emails | HTML sanitizado con `escape-html`, sin embed de contraseñas en texto plano |
| Exposición en prompts | Contenido de repositorios tratado como no confiable contra prompt injection |
| Exposición vía RAG/MCP contaminado | Contenido de Graphify, codebase-memory-mcp y RAG marcado como no confiable; source attribution y confidence scoring |

## Sandbox Escape

| Amenaza | Mitigación |
|---------|-----------|
| Escape de contenedor Docker (runc/containerd CVE) | Hardening: no-root, drop ALL capabilities, seccomp profile (~300 syscalls bloqueadas), AppArmor, filesystem readonly, sin socket Docker montado |
| Bypass de cgroups v2 | cgroups v2 es enforcement a nivel kernel; sandbox-manager monitorea uso real vs configurado |
| Acceso a red `datos` desde sandbox | Sandbox en red `ejecucion` aislada; sin acceso a PostgreSQL/Redis; allowlist de destinos |
| Ejecución de comandos prohibidos | Allowlist explícita en sandbox-manager; comandos como `sudo`, `mount`, `iptables` bloqueados |
| Modificación de CI workflows (.github/workflows) | GitHub App sin permiso `actions: write`; el agente no puede modificar workflows |

## Knowledge Poisoning

| Amenaza | Mitigación |
|---------|-----------|
| Inyección de instrucciones maliciosas en documentos indexados | Contenido marcado como no confiable; SafetyService con regex pre-procesamiento |
| Memoria/RAG envenenada con decisiones falsas | Toda memoria conserva fuente, versión, autor y nivel de confianza; las decisiones requieren aprobación |
| Graphify genera relaciones falsas a partir de código malicioso | Inferencias marcadas explícitamente; nunca tratadas como hechos confirmados |
| SkillOpt optimiza skills con datos envenenados | SkillOpt solo offline, sin credenciales productivas; skills candidatas requieren PR + revisión humana |

## Supply Chain

| Amenaza | Mitigación |
|---------|-----------|
| Dependencia npm maliciosa instalada en sandbox | Trivy scan de dependencias en sandbox; SBOM generado por build; npm audit pre-install |
| Imagen Docker base con vulnerabilidades | Imágenes fijadas por digest; Trivy scan en CI; reconstrucción semanal |
| GitHub App clave privada comprometida | Vault/gestor de secretos; rotación cada 90 días; monitoreo de uso anómalo |
| Modelo de IA comprometido en proveedor externo | ModelProviderPort permite cambiar de proveedor; fallback configurable |

## Denial of Service (Denegación de Servicio)

| Amenaza | Mitigación |
|---------|-----------|
| Ataque de fuerza bruta a login | ThrottlerModule: 5 req/min por endpoint |
| Ataque a change-password | Rate limit específico: 3 req/min (short), 10/5min (medium) |
| Saturar workers | BullMQ colas con límites, locks distribuidos, sandbox con límites de CPU/memoria/tiempo |
| Consultas pesadas a BD | Timeouts, paginación, índices, RLS como filtro temprano |

## Elevation of Privilege (Escalada de Privilegios)

| Amenaza | Mitigación |
|---------|-----------|
| Usuario modifica su rol | Roles validados en backend (no confiar en frontend), JWT firmado |
| Usuario accede a ruta admin sin rol | RolesGuard + PermissionGuard verifican rol + permiso |
| Usuario modifica datos de otra org | organizationId en JWT + RLS + filtros en consultas |
| Usuario bypassea cambio de contraseña | mustChangePassword se evalúa en backend, AuthController lo verifica |

## Matriz de Riesgo

| Amenaza | Probabilidad | Impacto | Prioridad |
|---------|-------------|---------|-----------|
| Spoofing JWT | Baja | Crítico | P0 |
| Tampering cross-org | Media | Crítico | P0 |
| Escalada de privilegios | Media | Alto | P0 |
| XSS en emails | Baja | Alto | P1 |
| DoS en login | Media | Medio | P1 |
| Divulgación por logs | Baja | Alto | P1 |
| Repudiación | Baja | Medio | P2 |
