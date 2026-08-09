# Decisiones Pendientes — InverAI

Última actualización: 2026-08-08

## D01 — Identidad y alcance de Pi
- **Estado**: Resuelto (ADR-0015)
- **Descripción**: Confirmar que Pi corresponde a Pi Coding Agent de earendil-works/pi. Definir si es worker obligatorio, alternativa o herramienta de pruebas.
- **ADR**: ADR-0015

## D02 — Responsabilidad de cada tipo de memoria
- **Estado**: Resuelto (ADR-0009, ADR-0010)
- **Descripción**: Determinar qué componente es responsable de cada tipo de memoria para evitar duplicidad entre RAG, Graphify, codebase-memory-mcp y Hermes.
- **ADR**: ADR-0009

## D03 — Versiones de componentes externos
- **Estado**: Pendiente
- **Descripción**: Seleccionar versiones o commits aprobados de agent-skills, Graphify, codebase-memory-mcp, SkillOpt, Hermes y Pi. Establecer frecuencia de actualización.
- **ADR**: ADR-0015 (parcial)

## D04 — Supabase administrado vs local
- **Estado**: Resuelto (ADR-0005)
- **Descripción**: Definir si Supabase será administrado o desplegado localmente y qué servicios se incluirán en Docker Compose.
- **ADR**: ADR-0005

## D05 — Política de datos enviados a proveedores externos
- **Estado**: Propuesto (ADR-0016, pendiente aprobación dirección + seguridad)
- **Descripción**: Definir qué tipo de datos pueden enviarse a proveedores externos sin comprometer propiedad intelectual, secretos comerciales o datos personales.
- **ADR**: ADR-0016

## D06 — Proveedores de IA autorizados para el MVP
- **Estado**: Propuesto (ADR-0017, pendiente aprobación dirección)
- **Descripción**: Elegir los proveedores que balanceen velocidad de integración, calidad de modelos, costo y seguridad de datos.
- **ADR**: ADR-0017

## D07 — Límites de costos y volumen de tareas
- **Estado**: Propuesto (ADR-0018, pendiente aprobación dirección)
- **Descripción**: Definir estrategia de límites inicial: sin límites, límite blando (alerta) o límite duro (bloqueo).
- **ADR**: ADR-0018

## D08 — Políticas de red, secretos y telemetría
- **Estado**: Resuelto (ADR-0020, ADR-0013, ADR-0014)
- **Descripción**: Aprobar políticas de red, secretos, retención de artefactos, telemetría y uso de datos para SkillOpt.
- **ADR**: ADR-0020, ADR-0021

## D09 — Política de retención y eliminación de datos
- **Estado**: Propuesto (ADR-0019, pendiente aprobación dirección + compliance)
- **Descripción**: Definir plazos de retención por tipo de dato que balanceen utilidad operativa, cumplimiento normativo y costo de almacenamiento.
- **ADR**: ADR-0019

## D10 — Estrategia de warm sandbox pool
- **Estado**: Pendiente
- **Descripción**: Diseñar e implementar pool de sandboxes pre-calentados para reducir latencia de inicio en tareas simples.
- **ADR**: ADR-0007 (riesgo identificado, sin diseño)

## D11 — Alcance de datos para SkillOpt
- **Estado**: Propuesto (ADR-0021, pendiente aprobación dirección + seguridad)
- **Descripción**: Determinar qué datos puede usar SkillOpt para entrenar y evaluar skills candidatas sin comprometer seguridad ni propiedad intelectual.
- **ADR**: ADR-0021

## D12 — Evaluación pre-producción de Firecracker/gVisor/Kata
- **Estado**: Pendiente
- **Descripción**: Evaluar alternativas de aislamiento reforzado antes de permitir sandboxes en repositorios críticos.
- **ADR**: ADR-0007

## D13 — GDPR compliance (DPIA, DPA, Art. 17, Art. 20)
- **Estado**: Pendiente
- **Descripción**: Completar documentación GDPR: Data Protection Impact Assessment, Data Processing Agreements, procedimientos Art. 17 y Art. 20.
- **ADR**: Pendiente

## D14 — Modelo local para el MVP
- **Estado**: Propuesto (ADR-0022, pendiente aprobación dirección + seguridad)
- **Descripción**: Determinar si el MVP requiere un modelo local o si los proveedores externos son suficientes.
- **ADR**: ADR-0022

## D15 — Rol Root formalización
- **Estado**: Resuelto (ADR-0025)
- **Descripción**: Formalizar el rol Root con justificación, controles y auditoría.
- **ADR**: ADR-0025

## D16 — Sandbox por tarea (aislamiento real en producción)
- **Estado**: Pendiente
- **Descripción**: Hermes-agent comparte contenedor entre tareas (solo aísla workspace con `mkdtemp`). Para producción se requiere sandbox efímero por tarea vía `SandboxManager` + `opencode-runtime` o equivalente. El spec §13 exige contenedores Docker efímeros con usuario no-root, sin privilegios, filesystem readonly, y destrucción al finalizar.
- **ADR**: ADR-0007 (riesgo identificado), ADR-0010

## D17 — Secret Manager (Vault o equivalente)
- **Estado**: Pendiente
- **Descripción**: Todos los secretos se manejan hoy por `.env`. El spec §19 requiere `SecretManagerPort` con rotación, revocación, y gestor externo (Vault o equivalente) para staging/producción. En desarrollo local solo `.env` con valores ficticios documentados en `.env.example`.
- **ADR**: Pendiente

## D18 — Test end-to-end del pipeline con repositorio real
- **Estado**: Pendiente
- **Descripción**: El pipeline (chat → requerimiento → tarea → branch → agente → commit → PR) no se ha probado con un repositorio real. El spec §15 exige pruebas obligatorias de concurrencia, locks, reintentos, caída de workers, recuperación de colas, y PRs duplicados.
- **ADR**: Pendiente
