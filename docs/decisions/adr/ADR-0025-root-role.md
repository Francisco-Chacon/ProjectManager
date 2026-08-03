# ADR-0025: Rol Root — Formalización y controles

**Estado:** Aceptado
**Fecha:** 2026-08-03
**Decisores:** Arquitecto Principal
**Referencia:** D15 en `docs/decisions/pending-decisions.md`

## Contexto

La especificación original define 6 roles: Cliente, Analista, Desarrollador, Revisor/Líder técnico, Administrador y Agente IA. Durante la implementación surgió la necesidad operativa de un rol de superadministrador para bootstrap, resolución de incidentes críticos, y gestión de la plataforma a nivel infraestructura.

El código actual implementa un rol "Root" con bypass total (`if (userRoles.includes("Root")) return true` en `permissions.guard.ts:20`) y presencia en 34 lugares del código. Este rol no estaba documentado en la especificación ni en ninguna decisión de arquitectura.

## Problema

Formalizar el rol Root con justificación, controles de seguridad, limitaciones y auditoría, o eliminarlo del código.

## Alternativas consideradas

### Alternativa A: Eliminar Root, usar solo Administrador

| Criterio | Evaluación |
|---|---|
| **Seguridad** | Máxima: sin bypass total, mínimo privilegio estricto |
| **Operatividad** | Baja: requiere configuración granular de permisos para cada operación de bootstrap |
| **Riesgo** | Ningún usuario puede desbloquear la plataforma si el único Admin pierde acceso |

**Conclusión:** Descartada. El bootstrap inicial y la resolución de incidentes requieren un rol con capacidades elevadas. Administrador con permisos granulares no cubre escenarios de emergencia.

### Alternativa B: Root con controles estrictos (seleccionada)

| Criterio | Evaluación |
|---|---|
| **Seguridad** | Alta con controles: MFA requerido, audit de cada uso, no usable vía API pública |
| **Operatividad** | Adecuada: permite bootstrap, recuperación de desastres, gestión de infraestructura |
| **Coherencia** | Compatible con mínimo privilegio si está adecuadamente restringido |

**Conclusión:** Seleccionada.

## Decisión

Se formaliza el rol Root con los siguientes controles:

1. **Propósito limitado**: solo para bootstrap inicial, resolución de incidentes P0, y gestión de infraestructura.
2. **MFA obligatorio**: toda sesión Root requiere autenticación de segundo factor.
3. **Auditoría completa**: cada acción Root se registra en `audit_events` con metadata extendida (IP, user agent, motivo).
4. **No usable vía API pública**: endpoints que requieren Root solo accesibles desde red interna o con token especial.
5. **Máximo 2 usuarios Root por organización**: evita proliferación del superusuario.
6. **Rotación de sesión**: sesiones Root expiran en 15 minutos (vs 1 hora normal).
7. **Alertas**: se genera notificación de seguridad cada vez que un usuario Root inicia sesión.

## Consecuencias

### Positivas
- Bootstrap y recuperación de desastres posibles sin depender de un solo Admin.
- Trazabilidad completa de acciones privilegiadas.
- El rol ya existe en código; esta decisión lo documenta y controla.

### Negativas
- Si los controles (MFA, expiración corta) no se implementan, Root es un backdoor.
- Los 2 usuarios Root deben ser de extrema confianza y entrenados en procedimientos de emergencia.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Abuso del rol Root | Baja | Catastrófico | MFA, auditoría, límite 2 usuarios, alertas |
| Token Root comprometido | Baja | Catastrófico | Sesión 15 min, rotación, invalidación remota |
| Root como bypass en guard | — | — | Intencional por diseño, compensado con controles arriba |

## Seguridad

El bypass en `permissions.guard.ts` (`Root → return true`) es intencional y necesario para operaciones de infraestructura que no están modeladas en el sistema de permisos modulares (ej: restart de workers, flush de Redis, rebuild de índices). Los controles de seguridad están en la capa de autenticación y sesión, no en el guard de permisos.

## Costo

Sin costo adicional. Root usa la misma infraestructura de auth que otros roles.

## Migración

No aplica. El rol ya existe en código. Esta decisión lo documenta formalmente.

## Rollback

Si se decide eliminar Root: quitar el bypass en `permissions.guard.ts`, eliminar el rol de la matriz de permisos, migrar usuarios Root a Administrador con permisos granulares completos.
