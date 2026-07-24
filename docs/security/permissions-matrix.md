# Matriz de Permisos — InverAI

| Módulo | Acción | Cliente | Analista | Desarrollador | Revisor | Administrador | Root |
|--------|--------|---------|----------|---------------|---------|---------------|------|
| **Users** | invite | - | - | - | - | ✓ | ✓ |
| **Users** | update | - | - | - | - | ✓ | ✓ |
| **Users** | delete | - | - | - | - | ✓ | ✓ |
| **Projects** | create | - | - | ✓ | ✓ | ✓ | ✓ |
| **Projects** | update | - | - | ✓ | ✓ | ✓ | ✓ |
| **Projects** | delete | - | - | - | - | ✓ | ✓ |
| **Tasks** | create | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Tasks** | approve | - | - | - | ✓ | ✓ | ✓ |
| **Tasks** | delete | - | - | - | - | ✓ | ✓ |
| **Requirements** | create | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Requirements** | approve | - | ✓ | - | ✓ | ✓ | ✓ |
| **Conversations** | create | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Conversations** | delete | - | - | ✓ | ✓ | ✓ | ✓ |
| **Repositories** | authorize | - | - | - | - | ✓ | ✓ |
| **Budgets** | configure | - | - | - | - | ✓ | ✓ |
| **Providers** | configure | - | - | - | - | ✓ | ✓ |
| **Settings** | read | - | - | - | - | ✓ | ✓ |
| **Settings** | write | - | - | - | - | ✓ | ✓ |
| **Audit** | view | - | ✓ | - | ✓ | ✓ | ✓ |
| **Skills** | create | - | - | ✓ | ✓ | ✓ | ✓ |
| **Skills** | approve | - | - | - | ✓ | ✓ | ✓ |
| **Skills** | publish | - | - | - | - | ✓ | ✓ |
| **Agents** | run | - | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Memory** | view | - | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Memory** | delete | - | - | - | - | ✓ | ✓ |

**Notas:**
- Root tiene acceso irrestricto a todas las operaciones
- Los permisos se validan en backend (AuthGuard → RolesGuard → PermissionGuard)
- El frontend oculta botones pero nunca es un control de seguridad
- Toda acción sensible se audita en `audit_events`
- La organización y proyecto actúan como primer filtro vía RLS
