# Matriz de Permisos — InverAI

| Módulo | Acción | Cliente | Analista | Desarrollador | Revisor | Administrador | Agente IA | Root |
|--------|--------|---------|----------|---------------|---------|---------------|------|
| **Users** | invite | - | - | - | - | ✓ | - | ✓ |
| **Users** | update | - | - | - | - | ✓ | - | ✓ |
| **Users** | delete | - | - | - | - | ✓ | - | ✓ |
| **Projects** | create | - | - | ✓ | ✓ | ✓ | - | ✓ |
| **Projects** | update | - | - | ✓ | ✓ | ✓ | - | ✓ |
| **Projects** | delete | - | - | - | - | ✓ | - | ✓ |
| **Tasks** | create | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Tasks** | approve | - | - | - | ✓ | ✓ | - | ✓ |
| **Tasks** | delete | - | - | - | - | ✓ | - | ✓ |
| **Requirements** | create | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Requirements** | approve | - | ✓ | - | ✓ | ✓ | - | ✓ |
| **Conversations** | create | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Conversations** | delete | - | - | ✓ | ✓ | ✓ | - | ✓ |
| **Repositories** | authorize | - | - | - | - | ✓ | - | ✓ |
| **Repositories** | read | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Budgets** | configure | - | - | - | - | ✓ | - | ✓ |
| **Providers** | configure | - | - | - | - | ✓ | - | ✓ |
| **Settings** | read | - | - | - | - | ✓ | - | ✓ |
| **Settings** | write | - | - | - | - | ✓ | - | ✓ |
| **Audit** | view | - | ✓ | - | ✓ | ✓ | - | ✓ |
| **Skills** | create | - | - | ✓ | ✓ | ✓ | - | ✓ |
| **Skills** | approve | - | - | - | ✓ | ✓ | - | ✓ |
| **Skills** | publish | - | - | - | - | ✓ | - | ✓ |
| **Agents** | run | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Agents** | configure | - | - | - | - | ✓ | - | ✓ |
| **Agents** | view_logs | - | - | ✓ | ✓ | ✓ | - | ✓ |
| **Agents** | disable | - | - | - | - | ✓ | - | ✓ |
| **Memory** | view | - | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Memory** | delete | - | - | - | - | ✓ | - | ✓ |

**Notas:**
- Root tiene acceso irrestricto a todas las operaciones (ADR-0025). Requiere MFA, sesión de 15 min, y auditoría completa.
- Agente IA actúa siempre mediado por el backend; nunca tiene acceso directo a APIs. Sus permisos son delegados por tarea.
- Los permisos se validan en backend (AuthGuard → RolesGuard → PermissionGuard)
- El frontend oculta botones pero nunca es un control de seguridad
- Toda acción sensible se audita en `audit_events`
- La organización y proyecto actúan como primer filtro vía RLS
