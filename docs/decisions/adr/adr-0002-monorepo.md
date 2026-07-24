# ADR-0002: Arquitectura monorepo

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Product Owner Técnico, Tech Lead

## Contexto

La plataforma InverAI está compuesta por múltiples artefactos desplegables y bibliotecas compartidas:

- **Aplicaciones:** frontend web (`apps/web`), API backend (`apps/api`)
- **Servicios aislables:** memory-service, sandbox-manager, agent-worker, codebase-memory-mcp
- **Trabajos batch:** graphify-job, skillopt-job
- **Paquetes compartidos:** contracts, domain, authorization, provider-adapters, agent-runtime-adapters, github-adapter, storage-adapters, observability, testing

El documento contractual establece que el sistema comienza como un monolito modular, pero los servicios de ejecución, memoria, indexación, Graphify, SkillOpt y workers deben poder ejecutarse como procesos aislados sin reescribir la lógica de negocio. Además, prohíbe dividir el sistema en microservicios sin un ADR aprobado.

El desafío es elegir una estructura de repositorio que permita:
- Compartir código entre servicios sin duplicación.
- Versionar y publicar contratos de forma atómica.
- Ejecutar builds y tests incrementales.
- Extraer servicios a procesos independientes cuando la carga o los requisitos operativos lo demanden.

## Problema

¿Cómo organizar el código fuente para maximizar la reutilización, mantener la coherencia de versiones, y permitir la evolución desde un monolito modular hacia servicios independientes, sin complejidad operativa innecesaria en la etapa MVP?

## Alternativas consideradas

### Alternativa A: Polyrepo (múltiples repositorios independientes)

| Criterio | Evaluación |
|---|---|
| **Aislamiento** | Máximo: cada servicio tiene su propio CI/CD, dependencias y ciclo de release. |
| **Reutilización** | Baja: los paquetes compartidos deben publicarse en un registry (npm privado) y versionarse manualmente. Cada cambio en `contracts` requiere publicar, actualizar dependencias en N repositorios y coordinar releases. |
| **Coherencia atómica** | Inexistente: un cambio que afecta frontend + backend + contracts requiere N PRs en N repositorios, sincronizados manualmente. |
| **Developer experience (DX)** | Baja: abrir 5 repositorios para hacer un cambio full-stack. Configuración duplicada de ESLint, Prettier, tsconfig, CI. |
| **Complejidad operativa** | Alta en etapa inicial: gestionar N pipelines, N dockerfiles, N conjuntos de secretos. Injustificable para un MVP con equipo pequeño. |

**Conclusión:** Descartada. Polyrepo es apropiado para equipos grandes con servicios independientes y ciclos de release desacoplados. Para un MVP con contratos compartidos frecuentes, añade fricción innecesaria.

### Alternativa B: Monorepo con pnpm workspaces + Turborepo

| Criterio | Evaluación |
|---|---|
| **Aislamiento** | Moderado pero suficiente: cada app/service/job tiene su propio `package.json`, tsconfig, dockerfile y punto de entrada. La estructura de carpetas refleja el bounded context. |
| **Reutilización** | Alta: los paquetes en `packages/` se referencian como dependencias locales (`"@inverai/contracts": "workspace:*"`). Los cambios se propagan instantáneamente sin publicar. |
| **Coherencia atómica** | Total: un solo PR puede modificar contracts, backend, frontend y tests simultáneamente. |
| **Developer experience** | Alta: `pnpm install` instala todo. Turborepo cachea builds y tests. `turbo run build --filter=@inverai/api` construye solo lo necesario. |
| **Complejidad operativa** | Baja: un CI pipeline, un conjunto de secretos, una configuración de lint/format/typecheck compartida. |
| **Riesgo de acoplamiento** | Moderado: la facilidad de compartir código puede llevar a dependencias indebidas entre bounded contexts. Se mitiga con reglas de importación (ESLint `no-restricted-imports`) y la estructura de carpetas. |

**Conclusión:** Seleccionada. Es la opción recomendada en AGENTS.md y la que mejor equilibra productividad MVP con evolución futura.

### Alternativa C: Nx (monorepo con build system integrado)

| Criterio | Evaluación |
|---|---|
| **Productividad** | Similar a Turborepo en features: cacheo, gráfico de dependencias, ejecución paralela. Nx ofrece generadores de código y plugins para NestJS, Next.js. |
| **Curva de aprendizaje** | Mayor: Nx tiene sus propias abstracciones (executors, generators, project.json) que se suman a las de NestJS y Next.js. |
| **Lock-in** | Moderado: aunque Nx es open source, su ecosistema de plugins y convenciones crea dependencia. Migrar de Nx a Turborepo o viceversa es costoso. |
| **Coherencia con AGENTS.md** | **Rechazada:** AGENTS.md especifica Turborepo como orquestador del monorepo. |

**Conclusión:** Rechazada por inconsistencia con la decisión tecnológica ya aprobada. Turborepo ofrece la misma capacidad con menor superficie de API propietaria.

### Alternativa D: Bazel (build system de Google)

| Criterio | Evaluación |
|---|---|
| **Rendimiento** | Excelente para monorepos gigantes (Google scale): cacheo remoto, ejecución distribuida, builds reproducibles. |
| **Complejidad** | Extrema para un MVP: requiere BUILD files para cada target, toolchains explícitos, y reglas específicas para TypeScript/Node.js que no son first-class. |
| **DX** | Baja: el ecosistema Node.js/TypeScript tiene soporte limitado en Bazel. Configurar Jest, ESLint, Prisma y Next.js requiere reglas custom. |
| **Adecuación al MVP** | Inadecuada: para un equipo pequeño y un monorepo de ~20 paquetes, Bazel es sobredimensionado. |

**Conclusión:** Descartada. Bazel resuelve problemas de escala que InverAI no tiene ni tendrá en el futuro previsible.

## Decisión

Se adopta la estructura monorepo con **pnpm workspaces + Turborepo**, organizada según la estructura base recomendada en AGENTS.md:

```
apps/
  web/          # Next.js App Router
  api/          # NestJS backend
services/
  memory-service/
  sandbox-manager/
  agent-worker/
  codebase-memory-mcp/
jobs/
  graphify-job/
  skillopt-job/
packages/
  contracts/           # Schemas Zod, DTOs, tipos compartidos
  domain/              # Entidades, value objects, casos de uso
  authorization/       # RBAC/ABAC, guards, políticas
  provider-adapters/   # ModelProviderPort + adaptadores concretos
  agent-runtime-adapters/
  github-adapter/
  storage-adapters/
  observability/
  testing/             # Fixtures, mocks, helpers de prueba
infra/                 # Dockerfiles, docker-compose, configs
docs/                  # Decisiones, arquitectura, seguridad, testing
```

Reglas de organización:

1. Cada `app/`, `service/` y `job/` es un package con su propio `package.json` y `tsconfig.json`.
2. Los `packages/` compartidos usan `"main"`, `"types"` y `"exports"` explícitos para controlar la API pública.
3. Turborepo define un pipeline con dependencias: `build`, `test`, `lint`, `typecheck`.
4. Las dependencias entre paquetes se expresan como `"@inverai/contracts": "workspace:*"`.
5. ESLint con `no-restricted-imports` impide que `apps/web` importe directamente de `services/` o viceversa.

## Consecuencias

### Positivas

- **Cambios atómicos full-stack:** un PR puede modificar contrato + API + frontend + tests en un solo commit.
- **Refactorización segura:** TypeScript propaga errores de tipos a través de todo el monorepo instantáneamente. Si se cambia un DTO en `contracts`, el compilador muestra todos los lugares afectados.
- **Cacheo inteligente:** Turborepo solo re-ejecuta los tests/lint/build de los paquetes cuyos inputs (código fuente, dependencias, configuración) cambiaron. En CI, esto reduce tiempos de pipeline drásticamente.
- **Configuración compartida:** tsconfig base, ESLint, Prettier y Jest se definen una vez en la raíz y se extienden por paquete.
- **Extracción progresiva:** cuando `memory-service` requiera su propio proceso, se crea su Dockerfile y se despliega independientemente, reutilizando los mismos `packages/`.

### Negativas

- **Acoplamiento accidental:** la facilidad de importar cualquier paquete puede erosionar los límites entre bounded contexts. Requiere disciplina y reglas de lint.
- **Builds más lentos en frío:** aunque Turborepo cachea, un `pnpm install` completo con todos los paquetes es más pesado que instalar un solo repo.
- **Versionado de paquetes públicos:** si en el futuro se decide publicar `@inverai/contracts` a npm, el modelo `workspace:*` requiere migración a versiones semánticas explícitas.
- **Tamaño del repo Git:** a medida que crece, `git clone` se vuelve más lento. Se mitiga con shallow clone (`--depth 1`) en CI.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Un desarrollador crea una dependencia circular entre paquetes | Media | Alto | ESLint rule `import/no-cycle` activada en CI; Turborepo detecta ciclos en el pipeline |
| El monorepo crece excesivamente (>50 packages) | Baja | Medio | Evaluar migración a Nx o extracción de servicios a repos independientes mediante ADR |
| Confusión sobre qué pertenece a cada paquete | Media | Medio | Documentar bounded contexts en `packages/*/README.md`; code reviews obligatorias |
| Turborepo introduce breaking changes | Baja | Bajo | Fijar versión exacta en `package.json`; lockfile en repo |

## Seguridad

- Las reglas de importación (`no-restricted-imports`) impiden que el frontend (`apps/web`) importe adaptadores de infraestructura o cualquier módulo que contenga secretos, tokens o lógica de autorización del backend.
- Cada `service/` corre con su propio `Dockerfile` y usuario no-root, limitando el blast radius si un servicio se ve comprometido.
- Los secretos se inyectan por ambiente (Docker Compose, GitHub Actions secrets, Vault en staging) y nunca se hardcodean en paquetes compartidos.

## Costo

| Concepto | Costo |
|---|---|
| Turborepo | Open source (MIT), $0 |
| pnpm | Open source (MIT), $0 |
| Infraestructura adicional | $0 (misma que ADR-0001) |

No hay costo de licenciamiento adicional respecto al stack base.

## Migración

No aplica. El proyecto nace como monorepo. No hay estructura previa que migrar.

## Rollback

Si en el futuro se decidiera migrar a polyrepo o Nx:

1. Cada `app/`, `service/` y `job/` se extraería a su propio repositorio con su historial Git preservado (usando `git subtree split` o `filter-repo`).
2. Los `packages/` compartidos se publicarían en un registry npm privado (GitHub Packages, npm Enterprise) con versionado semántico.
3. El tiempo estimado de migración es de 2-4 semanas para un monorepo de ~20 paquetes.
4. Se requiere un ADR específico que evalúe el contexto y las alternativas en el momento de la decisión.
