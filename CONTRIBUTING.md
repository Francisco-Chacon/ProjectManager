# Contribuir a InverAI

## Convenciones

### Ramas

- `feature/<nombre>` — features nuevas
- `fix/<nombre>` — correcciones
- `chore/<nombre>` — tareas de mantenimiento
- `security/<nombre>` — parches de seguridad

### Commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add user invitation flow
fix: validate password strength on change
chore: update dependencies
docs: add threat model
test: add cross-org isolation tests
refactor: extract password validator
security: sanitize email HTML output
```

### Pull Requests

- **No** hacer push directo a `main`, `master` o ramas protegidas
- **No** auto-merge
- Toda modificación debe terminar en PR
- CODEOWNERS debe aprobar
- Los checks obligatorios deben pasar:
  - ✅ typecheck
  - ✅ lint
  - ✅ tests unitarios
  - ✅ tests de seguridad (si aplica)
- PRs de más de 400 líneas deben dividirse en PRs encadenados

## Cambios Tecnológicos

Cualquier cambio del stack principal (framework, base de datos, proveedor) requiere un **ADR** (Architecture Decision Record) en `docs/decisions/adr/` que incluya:

- Contexto y problema
- Alternativas evaluadas
- Decisión y justificación
- Riesgos, seguridad y costo
- Plan de migración y rollback

## Revisión

- Mínimo un revisor técnico
- Para cambios de seguridad: dos revisores
- El revisor verifica que los tests pasen y no haya regresiones
