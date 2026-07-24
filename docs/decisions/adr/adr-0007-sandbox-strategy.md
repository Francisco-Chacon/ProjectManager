# ADR-0007: Estrategia de sandboxes con Docker

**Estado:** Aceptado
**Fecha:** 2026-07-21
**Decisores:** Arquitecto Principal, Especialista en Seguridad, Tech Lead

## Contexto

La plataforma InverAI ejecuta código generado por inteligencia artificial en repositorios de clientes. Este código puede contener errores, comportamiento inesperado o, en un escenario de prompt injection adversarial, comandos maliciosos. Ejecutar código de IA sin aislamiento en el mismo host donde corre la plataforma es inaceptable.

El documento contractual (AGENTS.md, secciones 13 y 14) exige:

- Contenedores Docker efímeros como implementación inicial.
- Usuario no-root, sin modo privilegiado, eliminación de capabilities, filesystem de solo lectura (salvo workspace).
- Red deshabilitada por defecto con allowlist de destinos.
- Allowlist de comandos, límites de CPU, memoria, disco, procesos, tiempo máximo, archivos modificados y líneas modificadas.
- Destrucción del sandbox al finalizar o fallar.
- Evaluar gVisor, Kata Containers o Firecracker antes de producción.
- No montar el socket Docker del host dentro del agente o sandbox.

## Problema

¿Cómo diseñar un sistema de sandboxes que permita ejecutar código generado por IA de forma segura, con mínimo privilegio, límites de recursos estrictos y aislamiento del host, utilizando Docker como tecnología inicial pero sin descartar un refuerzo futuro con gVisor/Kata/Firecracker?

## Alternativas consideradas

### Alternativa A: Máquinas virtuales por tarea

| Criterio | Evaluación |
|---|---|
| **Aislamiento** | Máximo: hypervisor-level isolation. Cada VM tiene su propio kernel. Escapar de una VM es significativamente más difícil que escapar de un contenedor. |
| **Latencia de inicio** | Alta: 30-120 segundos para provisionar y bootear una VM. Inaceptable para un ciclo de desarrollo interactivo donde el agente ejecuta comandos frecuentemente. |
| **Costo** | Alto: cada VM consume recursos fijos (RAM, CPU, disco) aunque el agente esté inactivo. |
| **Integración** | Compleja: requiere APIs de cloud provider (AWS EC2, GCP Compute) o un hypervisor local (KVM). El desarrollo local se complica. |
| **Coherencia con AGENTS.md** | Parcial: el contrato menciona evaluar Firecracker (microVMs) pero no VMs completas. |

**Conclusión:** Descartada. La latencia de inicio y el costo operativo son prohibitivos para el MVP. Las microVMs (Firecracker) se evaluarán en una fase posterior como refuerzo del aislamiento.

### Alternativa B: AWS Lambda / Cloud Functions como sandbox

| Criterio | Evaluación |
|---|---|
| **Aislamiento** | Alto: Firecracker microVMs en AWS Lambda. Entorno serverless gestionado. |
| **Restricciones** | Severas: timeout máximo de 15 minutos (Lambda) o 60 minutos (Fargate). Sin acceso a sistema de archivos persistente. Sin capacidad de clonar repositorios o ejecutar Docker-in-Docker. |
| **Limitaciones operativas** | Un agente necesita: clonar repositorio, modificar archivos, ejecutar `npm install`, correr tests, hacer `git commit`. Lambda no soporta este flujo de trabajo. |
| **Red** | Lambda tiene acceso a internet (difícil de restringir). |
| **Coherencia** | Rechazada: AGENTS.md especifica contenedores Docker efímeros. |

**Conclusión:** Descartada. Lambda y funciones serverless están diseñadas para ejecuciones cortas y stateless. Un agente de código necesita un entorno completo con sistema de archivos, git, Node.js y herramientas CLI.

### Alternativa C: Firecracker microVMs desde el inicio

| Criterio | Evaluación |
|---|---|
| **Aislamiento** | Excelente: cada microVM tiene su propio kernel mínimo (Linux 4.14+). Aislamiento de hypervisor sin el overhead de una VM completa. Usado por AWS Lambda y Fargate. |
| **Latencia de inicio** | Buena: 125ms-500ms dependiendo de la imagen. |
| **Madurez del ecosistema** | Limitada: Firecracker requiere un gestor de VMs (como containerd con firecracker-containerd) o usar una abstracción como Fly Machines. No es tan plug-and-play como Docker. |
| **Desarrollo local** | Complejo: Firecracker requiere KVM habilitado en el host. En CI (GitHub Actions), KVM no siempre está disponible. En macOS/Windows, requiere virtualización anidada. |
| **Tiempo al MVP** | Mayor: integrar Firecracker, gestionar imágenes de kernel y rootfs, y hacerlo funcionar en desarrollo local y CI añade 3-4 semanas al roadmap. |

**Conclusión:** Pospuesta. Firecracker es el candidato principal para el refuerzo de aislamiento antes de producción, pero para el MVP, la complejidad adicional no se justifica. La decisión actual es Docker + evaluación programada de Firecracker/gVisor/Kata.

### Alternativa D: Contenedores Docker efímeros con hardening (seleccionada)

| Criterio | Evaluación |
|---|---|
| **Aislamiento** | Moderado: contenedores comparten el kernel del host. Un escape de contenedor es posible (aunque difícil con hardening adecuado). No es aislamiento de hypervisor. |
| **Productividad** | Excelente: Docker está disponible en desarrollo local, CI y staging. El equipo ya lo conoce. Las imágenes se construyen con `Dockerfile`. |
| **Hardenizado** | Significativo sin privileged mode: usuario no-root, sin capabilities, filesystem readonly, red restringida, seccomp/AppArmor profiles, límites de recursos de cgroups v2. |
| **Latencia de inicio** | Baja: <1-5 segundos para crear y arrancar un contenedor. |
| **Coherencia con AGENTS.md** | **Total:** es exactamente lo que especifica el contrato como implementación inicial. |

**Conclusión:** Seleccionada.

## Decisión

Se implementa **Docker** como tecnología de sandbox gestionada por `sandbox-manager`, con hardening exhaustivo y preparación arquitectónica para migrar a Firecracker/gVisor/Kata cuando se requiera.

### Arquitectura

```
┌──────────────────────────────────────────────┐
│              ExecutionOrchestrator            │
│  (capa de aplicación, selecciona runtime)     │
└──────────────────┬───────────────────────────┘
                   │ createSandbox()
                   ▼
┌──────────────────────────────────────────────┐
│              SandboxManager                   │
│  - Crea contenedor con Dockerode              │
│  - Aplica perfil de seguridad                 │
│  - Monta workspace efímero                    │
│  - Inyecta credenciales efímeras              │
│  - Destruye al finalizar                      │
└──────────────────┬───────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────┐
│           Contenedor Docker Efímero           │
│  - Usuario no-root (uid 1000)                 │
│  - Sin privileged mode                        │
│  - Drop ALL capabilities                      │
│  - Filesystem readonly (salvo /workspace)     │
│  - Red: red interna "ejecucion"               │
│  - Allowlist de destinos de red               │
│  - Allowlist de comandos                      │
│  - Límites CPU, RAM, disco, procesos, tiempo  │
│  - Seccomp + AppArmor profile                 │
└──────────────────────────────────────────────┘
```

### Configuración de hardening por contenedor

```typescript
interface SandboxConfig {
  // Identidad
  sandboxId: string;
  taskId: string;
  runId: string;

  // Seguridad
  user: 'nonroot';                    // uid 1000, gid 1000
  privileged: false;
  capabilities: { drop: 'ALL' };
  seccompProfile: 'restricted';       // Perfil que bloquea syscalls peligrosas
  appArmorProfile: 'inverai-sandbox'; // Perfil que restringe paths y capabilities

  // Filesystem
  readonlyRootfs: true;               // / es readonly
  workspaceMount: string;             // /workspace es read-write, tmpfs efímero
  tmpfsMounts: ['/tmp', '/var/tmp'];  // Efímeros, no persisten en el host

  // Red
  networkName: 'ejecucion';           // Red Docker aislada
  networkEnabled: false;              // Deshabilitada por defecto
  allowedDomains: string[];           // Allowlist si se habilita
  allowedPorts: number[];             // Allowlist de puertos
  dnsServer: string;                  // DNS interno para resolver servicios de la plataforma

  // Recursos
  cpuLimit: string;                   // Ej: '2.0' (2 cores)
  cpuReservation: string;             // Ej: '1.0' (1 core garantizado)
  memoryLimit: string;                // Ej: '2g'
  memoryReservation: string;          // Ej: '512m'
  diskLimit: string;                  // Ej: '10g' (workspace + tmpfs)
  pidsLimit: number;                  // Ej: 256 (máximo de procesos)
  maxExecutionTime: number;           // Ej: 1800 segundos (30 min)

  // Comportamiento
  commandAllowlist: string[];         // Comandos permitidos (git, node, npm, npx, etc.)
  maxFilesChanged: number;            // Máximo de archivos que puede modificar
  maxLinesChanged: number;            // Máximo de líneas que puede modificar
  destroyOnComplete: true;            // Siempre destruir al finalizar
  destroyOnFailure: true;             // Siempre destruir al fallar
}
```

### Redes Docker

Siguiendo AGENTS.md sección 18:

| Red | Propósito | Acceso |
|---|---|---|
| `exposicion` | Reverse proxy → frontend | Solo reverse proxy y frontend |
| `aplicacion` | API → servicios internos (Redis, PostgreSQL, workers) | Solo backend y servicios de plataforma |
| `ejecucion` | Sandboxes ↔ API (para reportar progreso) | Sandboxes solo pueden hablar con API en allowlist |
| `conocimiento` | Servicios de memoria, RAG, Graphify, MCP | Aislada |
| `datos` | PostgreSQL, Redis | Solo servicios de plataforma |

Los sandboxes están en la red `ejecucion` y no tienen acceso a:
- La red `datos` (no pueden contactar PostgreSQL directamente).
- La red `aplicacion` (no pueden contactar Redis u otros servicios internos).
- Internet (salvo dominios en allowlist para clonar repositorios o instalar dependencias).

### sandbox-manager

El `sandbox-manager` es un servicio independiente (extraíble a proceso propio) responsable de:

1. **Crear sandbox**: levantar contenedor con la configuración de hardening.
2. **Preparar workspace**: clonar el repositorio en la rama de trabajo dentro del contenedor.
3. **Inyectar credenciales efímeras**: token de GitHub de corta duración, API key del modelo (si el sandbox necesita llamar a un LLM).
4. **Monitorear**: health checks periódicos, consumo de recursos, límites de tiempo.
5. **Destruir**: detener y eliminar el contenedor al finalizar (éxito, error, o timeout). Eliminar credenciales y archivos temporales.

### Allowlist de comandos

Solo se permiten comandos necesarios para el desarrollo:

```
git, node, npm, npx, pnpm, yarn, tsc, eslint, prettier,
python, pip, pytest, cargo, go, rustc, gcc, make, cmake,
bash, sh, cat, grep, find, ls, mkdir, rm, cp, mv, chmod,
curl, wget (solo a dominios allowlist), docker (solo cliente, sin socket)
```

Comandos prohibidos explícitamente: `sudo`, `su`, `mount`, `chown`, `iptables`, `systemctl`, `reboot`, `shutdown`, `nsenter`, `unshare`.

### Limpieza post-ejecución

Al finalizar (éxito o fallo), el `sandbox-manager` ejecuta en orden:

1. Detener el contenedor (`docker stop` con timeout de 10s, luego `docker kill`).
2. Eliminar el contenedor (`docker rm`).
3. Eliminar el volumen/workspace (`docker volume rm`).
4. Rotar credenciales efímeras (invalidar token de GitHub, API key temporal).
5. Registrar métricas de ejecución (duración, recursos usados, archivos/líneas modificados).

## Consecuencias

### Positivas

- **Desarrollo local idéntico:** el equipo desarrolla y testea con los mismos contenedores Docker que se usarán en staging. Sin diferencias de entorno.
- **Aislamiento multinivel:** aunque Docker comparte kernel, el hardening (no-root, no capabilities, seccomp, AppArmor, red aislada, allowlist de comandos) reduce drásticamente la superficie de ataque.
- **Portabilidad del enfoque:** el `SandboxManager` usa el puerto `SandboxPort`. Migrar de Docker a Firecracker es implementar un nuevo adaptador, no reescribir la lógica de orquestación.
- **Límites de recursos estrictos:** cgroups v2 garantiza que un sandbox no puede hacer DoS al host consumiendo toda la CPU/RAM/disco.
- **Cero persistencia:** los workspaces son tmpfs o volúmenes Docker efímeros. Al destruir el contenedor, todos los datos se eliminan. Cumple con el requisito de no dejar credenciales ni archivos temporales.
- **Traza completa:** cada sandbox tiene `correlation_id`, `task_id` y `run_id`. Las métricas de recursos se exportan a OpenTelemetry.

### Negativas

- **Aislamiento no absoluto:** un escape del contenedor Docker es posible si se descubre una vulnerabilidad en el kernel de Linux, runc o containerd. Esto no ocurre con VMs o Firecracker (cada uno tiene su propio kernel).
- **Overhead de creación/destrucción:** para tareas cortas (crear un commit simple), el tiempo de crear el contenedor, clonar el repo y preparar el workspace puede superar el tiempo de ejecución real.
- **Mantenimiento del perfil seccomp/AppArmor:** a medida que nuevos comandos se añaden a la allowlist, el perfil de seguridad debe actualizarse, lo cual requiere expertise en syscalls de Linux.
- **Imagen de sandbox pesada:** incluir git, Node.js, Python, Go y herramientas CLI en la imagen base puede resultar en ~2-5 GB. Se optimiza con multi-stage builds y caché de capas.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Escape de contenedor por vulnerabilidad en runc/containerd/kernel | Baja | Catastrófico | Hardening exhaustivo reduce la probabilidad. Monitoreo de CVEs para Docker, runc y kernel. Evaluación de gVisor/Kata/Firecracker antes de staging con repositorios críticos. |
| Un sandbox consume más recursos de los configurados (bypass de cgroups) | Muy baja | Medio | cgroups v2 es enforcement a nivel de kernel. Un proceso dentro del contenedor no puede escapar de sus propios cgroups. |
| La allowlist de comandos es demasiado restrictiva y bloquea operaciones legítimas | Media | Bajo | La allowlist se configura por tipo de tarea. Tareas específicas pueden solicitar expansión temporal (con aprobación). |
| El tiempo de creación del sandbox es excesivo para tareas simples | Alta | Medio | Implementar un pool de sandboxes pre-calentados (warm sandboxes) con el repositorio ya clonado. Solo se activa el workspace específico. |
| La imagen de sandbox contiene herramientas con vulnerabilidades conocidas | Media | Alto | Escanear imagen base con Trivy en CI. Actualizar herramientas automáticamente. Reconstruir imagen semanalmente. |

## Seguridad

### Principio de mínimo privilegio aplicado

| Capa | Restricción |
|---|---|
| Usuario | No-root (uid 1000) |
| Linux capabilities | Drop ALL (ni siquiera CAP_NET_BIND_SERVICE, CAP_SYS_PTRACE) |
| Syscalls | Seccomp profile que bloquea ~300 de ~400 syscalls (incluyendo `mount`, `ptrace`, `kexec_load`, `bpf`) |
| Filesystem | Readonly rootfs. Solo /workspace es read-write (tmpfs) |
| Red | Sin acceso a internet por defecto. Allowlist explícita de dominios. Sin acceso a redes internas de la plataforma |
| Procesos | Máximo 256 procesos simultáneos (evita fork bombs) |
| Tiempo | Máximo 30 minutos por ejecución |
| Disco | Máximo 10GB en workspace |

### Qué NO tiene el sandbox

- Socket de Docker del host (nunca montado, regla innegociable).
- Acceso a la red `datos` (PostgreSQL, Redis).
- Acceso a la red `aplicacion` (servicios internos).
- Variables de entorno con secretos de la plataforma.
- Capacidad de modificar su propia configuración de seguridad.
- Acceso a dispositivos del host (`/dev` restringido, sin `--device`).

### Evaluación pre-producción de alternativas de aislamiento reforzado

Antes de permitir sandboxes en repositorios críticos (producción), se evaluarán:

| Tecnología | Tipo de aislamiento | Latencia de inicio | Madurez |
|---|---|---|---|
| **gVisor** | Kernel de usuario (Sentry) que intercepta syscalls | ~200ms adicionales sobre Docker | Media (usado en Google Cloud Run, App Engine) |
| **Kata Containers** | Contenedores con VM ligera por pod (hypervisor) | ~1-3 segundos | Alta (usado en Azure,蚂蚁) |
| **Firecracker** | microVM con kernel propio | ~125-500ms | Alta (usado en AWS Lambda, Fargate) |

La evaluación considerará: superficie de ataque, rendimiento de I/O (crítico para `npm install`), compatibilidad con toolchain de desarrollo, y overhead operativo.

## Costo

| Concepto | Costo MVP |
|---|---|
| Docker Engine | Open source (Apache 2.0), $0 |
| Imágenes base de sandbox | Construcción propia, $0 |
| Recursos del host (CPU/RAM para sandboxes) | ~2-4 vCPUs y 4-8GB RAM adicionales en el servidor de staging |
| sandbox-manager | Desarrollo interno (~2-3 semanas) |

Para staging con múltiples sandboxes concurrentes, se recomienda un servidor con 8+ vCPUs y 16+ GB RAM.

## Migración

No aplica. Los sandboxes nacen con Docker.

### Migración futura a Firecracker

1. Implementar `FirecrackerAdapter` cumpliendo `SandboxPort`.
2. Construir imágenes de rootfs compatibles con Firecracker (basadas en Alpine o Ubuntu minimal).
3. Configurar firecracker-containerd en el host de staging.
4. Migrar tareas progresivamente (shadow mode: ejecutar en Docker y Firecracker en paralelo, comparar resultados).
5. Cuando Firecracker sea estable, cambiar el adaptador por defecto.

Tiempo estimado: 4-6 semanas.

## Rollback

Revertir la configuración del `SandboxManager` para usar el adaptador Docker en lugar de Firecracker. Los datos de ejecución están en PostgreSQL y no dependen del tipo de sandbox.
