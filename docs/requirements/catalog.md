# Catálogo de Requerimientos

## Plataforma interna de desarrollo asistido por inteligencia artificial

**Proyecto:** InverAI Platform
**Versión del documento:** 1.0 — Fase de Descubrimiento
**Fecha:** julio 2026
**Fuente contractual:** `especificacion-plataforma-ia.md` (cuerpo principal + Anexo Técnico A + Anexo Técnico B)
**Marco técnico:** `AGENTS.md`

---

## Resumen

| Grupo | Cantidad | IDs |
|---|---|---|
| Requerimientos Funcionales (RF) | 27 | RF-01 a RF-27 |
| Requerimientos No Funcionales (RNF) | 17 | RNF-01 a RNF-17 |
| Procedencia cuerpo principal | 14 RF + 7 RNF | Sección 11 |
| Procedencia Anexo A (memoria/RAG) | 5 RF + 4 RNF | Anexo Técnico A, A.3 |
| Procedencia Anexo B (ecosistema agentes) | 8 RF + 6 RNF | Anexo Técnico B, B.5 |

---

## Requerimientos Funcionales (RF-01 a RF-27)

---

### RF-01

- **ID:** RF-01
- **Descripción original:** El sistema permitirá autenticación y autorización basada en roles.
- **Interpretación técnica:** Implementar autenticación via Supabase Auth con JWT validados en backend. RBAC complementado con ABAC contextual. Roles: Cliente, Analista, Desarrollador, Revisor/Líder técnico, Administrador, Agente IA. El backend valida JWT, no confía en roles del navegador. Permisos evaluados por organización, proyecto, repositorio, ambiente, acción y clasificación de datos.
- **Actor(es):** Todos los roles (sistema transversal).
- **Prioridad:** Crítica — sin esto no hay plataforma.
- **Dependencias:** Supabase Auth, PostgreSQL (tablas de usuarios/roles), JWT middleware en NestJS.
- **Criterios de aceptación:**
  - El sistema rechaza solicitudes sin JWT válido.
  - El sistema rechaza JWT con rol alterado desde el cliente.
  - Un usuario solo ve/opera sobre recursos de su organización.
  - Cada endpoint verifica permisos antes de ejecutar.
- **Casos negativos:**
  - JWT expirado: respuesta 401.
  - Rol insuficiente: respuesta 403 con mensaje descriptivo (sin revelar existencia del recurso).
  - Token de otra organización: denegar acceso.
  - Intento de escalamiento de rol desde frontend: el backend ignora roles del cuerpo de la petición.
- **Riesgos:** Suplantación de identidad, JWT sin rotación, roles mal configurados, bypass de autorización.
- **Evidencia esperada:** Pruebas de API por rol, pruebas de acceso cruzado entre organizaciones, tests de JWT inválido/expirado/manipulado.

---

### RF-02

- **ID:** RF-02
- **Descripción original:** El usuario podrá crear conversaciones y adjuntar texto, audio, imágenes y documentos permitidos.
- **Interpretación técnica:** Interfaz de chat multimodal con upload de archivos. Texto como entrada principal; audio con transcripción; imágenes con procesamiento multimodal; documentos con extracción de texto. Validación de formatos, tamaño, MIME, hash y antivirus antes del procesamiento. Almacenamiento en ObjectStoragePort (Supabase Storage/MinIO).
- **Actor(es):** Cliente, Analista, Desarrollador.
- **Prioridad:** Alta — es el punto de entrada de la plataforma.
- **Dependencias:** ObjectStoragePort, proveedor de transcripción, proveedor multimodal, antivirus, frontend (Next.js + shadcn).
- **Criterios de aceptación:**
  - El usuario puede enviar texto y recibir respuesta.
  - El usuario puede adjuntar al menos una imagen (.png/.jpg), un audio (.mp3/.wav), y un documento (.pdf/.docx).
  - Archivos con formato no permitido son rechazados con mensaje claro.
  - Archivos que excedan el límite de tamaño son rechazados.
  - Cada adjunto muestra estado de procesamiento (cargando, procesado, error).
- **Casos negativos:**
  - Archivo corrupto: rechazar con mensaje.
  - Archivo con MIME falso (extensión cambiada): detectar y rechazar.
  - Archivo con virus: rechazar y registrar incidente.
  - Archivo de 0 bytes: rechazar.
  - Sin conexión a ObjectStorage: error controlado sin revelar infraestructura.
- **Riesgos:** Upload de malware, prompt injection via documentos/imágenes, fuga de datos via adjuntos, DoS por archivos masivos.
- **Evidencia esperada:** Pruebas E2E de chat multimodal con cada tipo de adjunto, pruebas de rechazo de formatos/size/MIME, test de antivirus.

---

### RF-03

- **ID:** RF-03
- **Descripción original:** La IA generará un requerimiento formal editable con criterios de aceptación.
- **Interpretación técnica:** El backend recibe la conversación/adjuntos, construye un prompt estructurado, consulta al ModelProviderPort y genera un requerimiento con: título, descripción, alcance, criterios de aceptación, prioridad, impacto, dependencias identificadas, preguntas pendientes. El resultado se presenta en UI editable (React Hook Form + Zod). El requerimiento conserva relación con la solicitud original (conversación, adjuntos).
- **Actor(es):** Cliente (crea), Analista (revisa/corrige/aprueba).
- **Prioridad:** Alta — núcleo del flujo de formalización.
- **Dependencias:** ModelProviderPort, frontend de requerimientos, memory-service (guarda la solicitud original).
- **Criterios de aceptación:**
  - El sistema genera un requerimiento con al menos: título, descripción, criterios de aceptación.
  - El resultado es editable por el usuario antes de aprobación.
  - Se conserva el vínculo con la conversación y adjuntos originales.
  - Si el modelo no puede generar el requerimiento, se informa al usuario sin bloquear la interfaz.
  - El requerimiento incluye preguntas de aclaración cuando detecta ambigüedad.
- **Casos negativos:**
  - Prompt vacío o solo adjuntos sin texto: solicitar texto mínimo.
  - El modelo devuelve formato inválido: reintentar o delegar a revisión humana.
  - Timeout del proveedor: fallback a otro modelo o notificar indisponibilidad.
  - Contenido ofensivo/ilegal en la solicitud: filtro de contenido y rechazo.
- **Riesgos:** Alucinación del modelo generando requerimientos incorrectos, costos excesivos por reintentos, sesgo del modelo.
- **Evidencia esperada:** Pruebas de generación con diferentes tipos de solicitud, pruebas de edición, pruebas de fallback de proveedor, registro de costo.

---

### RF-04

- **ID:** RF-04
- **Descripción original:** Los requerimientos aprobados podrán vincularse o convertirse en issues.
- **Interpretación técnica:** Al aprobarse un requerimiento, el Analista puede crear un issue en GitHub vinculado al repositorio destino. El sistema usa GitHubPort (Octokit) para crear el issue con título, body (requerimiento formateado), labels, y vincula el ID interno con el issue_number. La relación requerimiento↔issue se persiste en PostgreSQL.
- **Actor(es):** Analista, Administrador.
- **Prioridad:** Media — automatiza flujo, pero no es crítico para MVP.
- **Dependencias:** RF-03, GitHubPort, repositorio autorizado.
- **Criterios de aceptación:**
  - Un requerimiento aprobado puede generar un issue en GitHub.
  - El issue incluye descripción, criterios de aceptación y referencia al requerimiento.
  - Si el issue ya existe, no se duplica.
  - Solo repositorios autorizados pueden recibir issues desde la plataforma.
- **Casos negativos:**
  - Repositorio no autorizado: rechazar.
  - Token de GitHub expirado: error controlado y renovación.
  - Issue duplicado: detectar y notificar.
  - Sin permisos de escritura en el repo: error claro.
- **Riesgos:** Spam de issues, token de GitHub comprometido, fuga de información interna via issues públicos.
- **Evidencia esperada:** Prueba de creación de issue con trazabilidad, prueba de no-duplicación, verificación en GitHub.

---

### RF-05

- **ID:** RF-05
- **Descripción original:** Usuarios autorizados podrán seleccionar un repositorio previamente habilitado.
- **Interpretación técnica:** El backend expone lista de repositorios autorizados para el usuario/proyecto/organización. La autorización es explícita: un repo no aparece a menos que un Administrador lo haya habilitado para esa org/proyecto. La selección persiste en la tarea y condiciona las operaciones subsiguientes.
- **Actor(es):** Desarrollador, Analista, Administrador.
- **Prioridad:** Alta — requisito para ejecución de tareas.
- **Dependencias:** RF-01, GitHubPort, tabla de repositorios autorizados.
- **Criterios de aceptación:**
  - Solo repositorios autorizados aparecen en el selector.
  - Un Administrador puede habilitar/deshabilitar repositorios.
  - El repositorio seleccionado se asocia a la tarea y al run.
  - Repositorios de otras organizaciones no son visibles.
- **Casos negativos:**
  - Repositorio no autorizado via API: 403.
  - Repositorio eliminado de GitHub: notificar inconsistencia.
  - Sin repositorios autorizados: mostrar mensaje instructivo.
- **Riesgos:** Listado de repositorios sensibles, habilitación accidental de repo incorrecto.
- **Evidencia esperada:** Pruebas de filtrado por organización/proyecto/rol, prueba de administrador habilitando repositorio.

---

### RF-06

- **ID:** RF-06
- **Descripción original:** El agente creará una rama de trabajo y realizará cambios únicamente en ella.
- **Interpretación técnica:** Al iniciar una tarea, el sandbox-manager crea un workspace efímero, clona el repositorio en el commit base, y crea una rama con nombre determinista (ej: `agent/{task_id}/{timestamp}`). El AgentRuntimePort ejecuta los cambios exclusivamente en esa rama. Se implementa lock distribuido (Redis) para garantizar un solo escritor por worktree. El sandbox tiene filesystem con solo-lectura salvo el workspace.
- **Actor(es):** Agente IA (ejecuta), Desarrollador (dispara).
- **Prioridad:** Crítica — regla innegociable.
- **Dependencias:** RF-05, sandbox-manager, GitHubPort, Redis (locks), AgentRuntimePort.
- **Criterios de aceptación:**
  - Cada tarea crea una rama única y aislada.
  - El agente no puede escribir en main/master ni ramas protegidas.
  - No puede haber dos escritores activos sobre el mismo worktree.
  - La rama sigue la convención de nomenclatura definida.
  - El workspace se destruye al finalizar (éxito o fallo).
- **Casos negativos:**
  - Intento de push a rama protegida: bloqueado por branch protection + agente.
  - Lock ya tomado para el worktree: rechazar con mensaje.
  - Error de clonado: reintentar o fallar con registro.
  - Disco lleno en sandbox: detener y notificar.
- **Riesgos:** Colisión de ramas, lock no liberado (deadlock), corrupción del workspace, escape del sandbox.
- **Evidencia esperada:** Prueba de creación de rama, prueba de lock de worktree, prueba de destrucción de workspace, verificación de branch protection.

---

### RF-07

- **ID:** RF-07
- **Descripción original:** El agente ejecutará validaciones configuradas y registrará resultados.
- **Interpretación técnica:** Antes de abrir PR, el agente ejecuta en el sandbox: lint, type checking, build, pruebas unitarias/de integración, y análisis de seguridad configurados para el repositorio. Los resultados (éxito/fallo, output, duración) se registran en agent_runs/tool_calls. Si alguna validación falla, el agente se detiene y reporta. La configuración de validaciones depende del repositorio (archivo de configuración versionado).
- **Actor(es):** Agente IA.
- **Prioridad:** Alta — garantiza calidad pre-PR.
- **Dependencias:** RF-06, sandbox-manager, configuración de validaciones por repositorio.
- **Criterios de aceptación:**
  - El agente ejecuta al menos lint, build y pruebas del proyecto.
  - Resultados se registran con timestamp, output y estado.
  - Fallo en validación detiene el flujo (no se abre PR).
  - El reporte de validaciones se incluye en el PR.
- **Casos negativos:**
  - Comando de validación no definido: registrar advertencia, no bloquear.
  - Timeout de validación: detener y reportar.
  - Validación pasa pero no cubre los cambios: riesgo documentado.
  - Sandbox sin herramientas (node, etc.): error de configuración.
- **Riesgos:** Validaciones insuficientes (falsos positivos), tiempo excesivo de validación, herramientas maliciosas en el repo.
- **Evidencia esperada:** Registro de validaciones en auditoría, PR con reporte de checks, prueba de detención por fallo.

---

### RF-08

- **ID:** RF-08
- **Descripción original:** El sistema abrirá un pull request con resumen, pruebas, riesgos y archivos modificados.
- **Interpretación técnica:** Tras validaciones exitosas, el agente crea commits en la rama de trabajo, hace push, y abre un PR via GitHubPort. El PR incluye: título descriptivo, body con resumen de cambios, archivos modificados, pruebas ejecutadas y resultados, riesgos identificados, pasos de validación para el revisor, y referencia al requerimiento/tarea original. El PR nunca hace merge automático.
- **Actor(es):** Agente IA (crea), Revisor/Líder técnico (revisa/aprueba).
- **Prioridad:** Crítica — es el entregable de cada tarea.
- **Dependencias:** RF-06, RF-07, GitHubPort.
- **Criterios de aceptación:**
  - El PR incluye título, descripción, lista de archivos, pruebas, y riesgos.
  - El PR referencia la tarea y requerimiento original.
  - El PR queda abierto, no mergeado.
  - El PR no puede ser mergeado por la identidad del agente.
  - Si ya existe un PR para la misma tarea, se actualiza (no se duplica).
- **Casos negativos:**
  - Push rechazado (branch protection): error registrado.
  - PR duplicado: actualizar existente.
  - Sin cambios (diff vacío): no crear PR, notificar.
  - Error de GitHub API: reintento con backoff.
- **Riesgos:** PR mal formateado, información sensible en descripción de PR, PR duplicado.
- **Evidencia esperada:** PR visible en GitHub, inspección de contenido del PR, prueba de no-duplicación.

---

### RF-09

- **ID:** RF-09
- **Descripción original:** El agente no podrá hacer merge ni modificar directamente ramas protegidas.
- **Interpretación técnica:** Control de doble capa: (1) el AgentRuntimePort tiene prohibido ejecutar comandos de merge o push a ramas protegidas, (2) GitHub branch protection bloquea cualquier push directo a main y requiere PR + revisión humana. Los permisos de la GitHub App excluyen explícitamente merge y administración de reglas de protección.
- **Actor(es):** Agente IA (limitado), Sistema.
- **Prioridad:** Crítica — regla innegociable.
- **Dependencias:** RF-06, RF-08, GitHub App permissions, branch protection rules.
- **Criterios de aceptación:**
  - El agente no puede ejecutar `git push origin main`.
  - La GitHub App no tiene permiso de merge.
  - Intentar merge desde el agente resulta en error bloqueante.
  - Branch protection exige PR + approval + status checks en main.
  - CODEOWNERS está configurado.
- **Casos negativos:**
  - Intento de force push: bloqueado.
  - Intento de bypass via API de GitHub: permiso denegado.
  - Admin desactiva branch protection: alerta de seguridad.
- **Riesgos:** Configuración incorrecta de branch protection, token con más permisos de los necesarios.
- **Evidencia esperada:** Prueba de rechazo de push a main, verificación de permisos de GitHub App, branch protection activa.

---

### RF-10

- **ID:** RF-10
- **Descripción original:** Administradores podrán gestionar proveedores, claves, modelos, límites y skills.
- **Interpretación técnica:** Panel de administración con: (a) gestión de ModelProviderPort — agregar/quitar/editar proveedores, configurar modelos disponibles, API keys (nunca visibles en frontend), (b) límites por org/proyecto/rol/tarea — presupuestos, tokens máximos, tareas máximas por período, (c) skills — importar, versionar, revisar, aprobar, deshabilitar, archivar. El panel usa RBAC/ABAC para determinar qué ve cada admin.
- **Actor(es):** Administrador.
- **Prioridad:** Alta — necesario para gobernanza.
- **Dependencias:** RF-01, ModelProviderPort, SecretManagerPort, skill catalog.
- **Criterios de aceptación:**
  - Admin puede agregar un proveedor con nombre, tipo, configuración (sin ver API key en texto plano).
  - Admin puede establecer presupuesto mensual por organización.
  - Admin puede importar una skill, revisarla y publicarla.
  - Admin puede ver y gestionar límites por rol.
  - Cambios en configuración no requieren redeploy.
- **Casos negativos:**
  - No-admin intenta acceder al panel: 403.
  - API key inválida al probar proveedor: error descriptivo.
  - Skill sin revisión intenta publicarse: bloqueado.
  - Límite de presupuesto excedido: notificar y bloquear nuevas tareas.
- **Riesgos:** API keys expuestas en UI, admin malicioso, cambios sin auditoría.
- **Evidencia esperada:** Pruebas de panel admin por rol, test de ocultamiento de API keys, auditoría de cambios de configuración.

---

### RF-11

- **ID:** RF-11
- **Descripción original:** El sistema mantendrá historial y auditoría de las acciones.
- **Interpretación técnica:** Tabla `audit_events` inmutable (append-only) en PostgreSQL. Registra: timestamp, user_id, organization_id, project_id, task_id, run_id, action, resource_type, resource_id, old_value, new_value, metadata, correlation_id. Cubre: login/logout, creación/edición/aprobación de requerimientos, selección de repo, inicio/fin de tareas, llamadas a herramientas, costos, creación de PR, cambios de configuración, incidentes de seguridad. Los logs usan Pino con JSON estructurado y redacción de secretos.
- **Actor(es):** Sistema (automático), Administrador (consulta).
- **Prioridad:** Alta — trazabilidad obligatoria.
- **Dependencias:** PostgreSQL, Pino/OpenTelemetry.
- **Criterios de aceptación:**
  - Toda acción relevante genera un registro de auditoría.
  - Los registros incluyen correlation_id, task_id y run_id.
  - Ningún registro contiene secretos o datos sensibles sin redactar.
  - El registro es inmutable (no se puede modificar ni eliminar via API).
  - Admin puede consultar y exportar auditoría con filtros.
- **Casos negativos:**
  - Intento de modificar/eliminar registro de auditoría: rechazado.
  - Falla de escritura en auditoría: la operación principal también falla (transaccionalidad).
  - Registro con información sensible accidental: redacción automática.
- **Riesgos:** Fuga de datos en logs, rendimiento por volumen de auditoría, registro insuficiente.
- **Evidencia esperada:** Registros de auditoría en BD, pruebas de inmutabilidad, verificación de redacción de secretos.

---

### RF-12

- **ID:** RF-12
- **Descripción original:** La interfaz incluirá ajustes básicos, modo claro/oscuro, búsqueda y filtros.
- **Interpretación técnica:** Next.js con Tailwind CSS + shadcn/ui + tema claro/oscuro (next-themes). Componentes: ThemeToggle, SearchBar (búsqueda textual en conversaciones/requerimientos), Filters (por estado, fecha, proyecto, prioridad), NotificationBell (estado de tareas via SSE/WebSocket). Diseño responsive (mobile-first). WCAG 2.1 AA. La UI consulta permisos al backend, no decide visibilidad.
- **Actor(es):** Todos los roles.
- **Prioridad:** Media — mejora experiencia pero no es crítico funcional.
- **Dependencias:** Next.js, Tailwind, shadcn/ui, TanStack Query, SSE/WebSocket.
- **Criterios de aceptación:**
  - El tema cambia entre claro y oscuro sin recargar.
  - La preferencia de tema persiste por usuario.
  - La búsqueda filtra conversaciones y requerimientos por texto.
  - Los filtros por estado/fecha/proyecto funcionan.
  - La interfaz es usable en mobile (viewport 320px).
  - Componentes pasan verificación de contraste WCAG AA.
- **Casos negativos:**
  - Búsqueda sin resultados: mostrar estado vacío.
  - Filtros combinados sin resultados: mensaje claro.
  - SSE desconectado: reconectar automáticamente.
- **Riesgos:** Componentes no accesibles, mal rendimiento en mobile.
- **Evidencia esperada:** Screenshots de tema claro/oscuro, test de búsqueda, test responsive, contraste AA.

---

### RF-13

- **ID:** RF-13
- **Descripción original:** Usuarios autorizados podrán solicitar la creación inicial de un sistema, módulo, servicio o aplicación en un repositorio nuevo, vacío o previamente habilitado.
- **Interpretación técnica:** Extensión del flujo de ejecución. A partir de un requerimiento aprobado con tipo "nuevo proyecto", el agente genera scaffolding inicial: estructura de archivos, configuración, dependencias, modelos, APIs, pruebas, CI/CD. Usa plantillas autorizadas y skills aprobadas. Puede operar sobre repositorios vacíos existentes o sobre uno nuevo creado por Administrador. El resultado se entrega via PR(s) incrementales.
- **Actor(es):** Desarrollador (solicita), Analista (aprueba requerimiento), Agente IA (ejecuta).
- **Prioridad:** Alta — diferenciador clave de la plataforma.
- **Dependencias:** RF-03, RF-05, RF-06, RF-07, RF-08, catálogo de plantillas autorizadas, skills aprobadas.
- **Criterios de aceptación:**
  - Un requerimiento aprobado de tipo "nuevo proyecto" desencadena scaffolding.
  - El agente genera estructura base con al menos: package.json, tsconfig, tests, README.
  - El resultado se entrega en uno o más PRs revisables.
  - Si el proyecto es grande (>N archivos), se divide en PRs incrementales (RF-14).
  - Solo arquitecturas y tecnologías autorizadas son utilizadas.
- **Casos negativos:**
  - Repositorio no vacío sin autorización para sobrescribir: error.
  - Requerimiento ambiguo para scaffolding: solicitar aclaración.
  - Tecnología solicitada no autorizada: rechazar con explicación.
  - Fallo en scaffolding: workspace limpio, error registrado.
- **Riesgos:** Scaffolding incorrecto que requiera reescritura total, dependencias desactualizadas, arquitectura no validada por humano antes de continuar.
- **Evidencia esperada:** PR con scaffolding en repo nuevo/vacío, validaciones pasando, estructura verificable.

---

### RF-14

- **ID:** RF-14
- **Descripción original:** El agente dividirá los sistemas de mayor alcance en entregas incrementales y generará uno o varios pull requests revisables, sin realizar despliegues ni fusiones automáticas.
- **Interpretación técnica:** Al analizar un requerimiento de alto alcance, el agente planifica épicas/historias incrementales. Cada incremento produce una rama independiente y un PR. El orden respeta dependencias técnicas (ej: primero modelos, luego APIs, luego frontend). La planificación es revisable/aprobable antes de ejecutar. No hay despliegue automático en ninguna etapa.
- **Actor(es):** Agente IA (planifica/ejecuta), Desarrollador/Líder técnico (revisa plan).
- **Prioridad:** Alta — evita PRs inmanejables.
- **Dependencias:** RF-06, RF-08, RF-13, planificación del agente.
- **Criterios de aceptación:**
  - Proyectos > N componentes generan plan de entregas incrementales.
  - Cada incremento es un PR independiente con dependencias documentadas.
  - El plan se presenta para revisión antes de ejecutar.
  - Ningún incremento hace merge automático ni despliegue.
  - El orden de PRs respeta dependencias técnicas.
- **Casos negativos:**
  - Plan no aprobado: no se ejecuta nada.
  - Incremento N falla: los siguientes se bloquean hasta resolver.
  - PRs fuera de orden: detectar y advertir.
  - Proyecto demasiado grande para planificar: solicitar división manual.
- **Riesgos:** Planificación incorrecta que genere retrabajo, PRs interdependientes mal ordenados, scope creep.
- **Evidencia esperada:** Plan de incrementos documentado, múltiples PRs secuenciales, trazabilidad de dependencias.

---

### RF-15

- **ID:** RF-15
- **Descripción original:** El sistema mantendrá memoria persistente por organización, proyecto y repositorio, separada de la conversación activa.
- **Interpretación técnica:** Implementar memory-service como módulo propio dentro del monolito modular. Tipos de memoria: trabajo, episódica, semántica, procedimental, organizacional, decisiones. Almacenamiento: PostgreSQL para entidades/relaciones, pgvector para embeddings, ObjectStorage para documentos/artefactos. Ciclo de vida: captura → clasificación → normalización → aprobación → indexación → recuperación → consolidación/olvido. Aislamiento estricto por organization_id, project_id, repository_id.
- **Actor(es):** Sistema (automático), Analista/Admin (revisan/aprueban memorias).
- **Prioridad:** Alta — habilita continuidad entre sesiones y evita repetir análisis.
- **Dependencias:** PostgreSQL, pgvector, memory-service, ObjectStoragePort.
- **Criterios de aceptación:**
  - Memorias de un proyecto no son accesibles desde otro proyecto.
  - Cada memoria conserva: fuente, versión, fecha, autor, clasificación, permisos, nivel de confianza.
  - Las memorias pueden consultarse, corregirse, aprobarse, archivarse y eliminarse.
  - Las memorias vencidas o de baja utilidad se archivan automáticamente.
  - La recuperación aplica filtros de autorización antes de entregar resultados.
- **Casos negativos:**
  - Intento de acceder a memoria de otro proyecto: bloqueado.
  - Memoria sin clasificación: no se indexa para búsqueda.
  - Conflicto entre memorias (versiones contradictorias): marcar y notificar.
  - Falla de pgvector: la búsqueda textual sigue funcionando.
- **Riesgos:** Fuga de información entre proyectos, memorias mal clasificadas, confianza excesiva en memorias no verificadas.
- **Evidencia esperada:** Pruebas de aislamiento de memoria entre proyectos, test de ciclo de vida completo, verificación de filtros de autorización.

---

### RF-16

- **ID:** RF-16
- **Descripción original:** El usuario autorizado podrá consultar, corregir, aprobar, archivar o eliminar memorias del proyecto según su rol.
- **Interpretación técnica:** Interfaz de gestión de memorias accesible según rol: Analista puede revisar y corregir memorias semánticas/procedimentales; Admin puede gestionar todas; Cliente no tiene acceso. Las operaciones de modificación generan nueva versión (no edición destructiva). La eliminación es lógica (soft delete) con política de retención.
- **Actor(es):** Analista, Administrador.
- **Prioridad:** Media — gobernanza de memoria.
- **Dependencias:** RF-15, memory-service, UI de gestión.
- **Criterios de aceptación:**
  - Usuario con rol adecuado puede listar memorias de su proyecto.
  - Puede editar contenido y guardar como nueva versión.
  - Puede aprobar una memoria pendiente de revisión.
  - Puede archivar memorias obsoletas.
  - Puede solicitar eliminación (soft delete con retención).
- **Casos negativos:**
  - Usuario sin permiso intenta modificar memoria: 403.
  - Eliminación permanente sin período de retención: bloqueado.
  - Edición de memoria aprobada sin crear nueva versión: no permitido.
- **Riesgos:** Eliminación accidental de memoria crítica, modificaciones maliciosas.
- **Evidencia esperada:** Pruebas CRUD de memorias por rol, test de versionado, test de soft delete.

---

### RF-17

- **ID:** RF-17
- **Descripción original:** El orquestador realizará recuperación RAG con filtros de permisos, metadatos, vigencia y fuente antes de construir el contexto.
- **Interpretación técnica:** La recuperación RAG es una paso del AgentRuntimePort antes de enviar el prompt al modelo. Combina: búsqueda textual (PostgreSQL full-text search) + similitud vectorial (pgvector) + filtros de metadatos + filtros de autorización (organization_id, project_id, repository_id, role, clasificación). Aplica reordenamiento por vigencia, autoridad de fuente, utilidad previa. Entrega paquete compacto con citas y advertencias.
- **Actor(es):** Orquestador/Agente IA (sistema).
- **Prioridad:** Alta — calidad del contexto es crítica para resultados.
- **Dependencias:** RF-15, pgvector, PostgreSQL FTS, memory-service.
- **Criterios de aceptación:**
  - Búsqueda híbrida combina resultados textuales y vectoriales.
  - Filtros de autorización se aplican antes de entregar resultados al modelo.
  - Cada fragmento recuperado incluye cita (fuente, versión, archivo).
  - Contenido sin fuente verificable se marca como no confiable.
  - Los resultados se reordenan por relevancia antes de incluir en contexto.
- **Casos negativos:**
  - Sin resultados relevantes: contexto vacío (no inventar).
  - Fuga de datos de otro proyecto via向量: filtros lo bloquean.
  - Índice vectorial desactualizado: búsqueda textual como fallback.
  - Prompt injection en contenido recuperado: marcado como no confiable.
- **Riesgos:** Recuperación irrelevante que confunda al modelo, fuga de datos entre proyectos via向量similarity sin filtros, prompt injection via documentos indexados.
- **Evidencia esperada:** Pruebas de búsqueda híbrida, test de filtros de autorización, test de citas en respuestas, medición de precisión/cobertura.

---

### RF-18

- **ID:** RF-18
- **Descripción original:** Cada respuesta o ejecución basada en memoria registrará los fragmentos y versiones utilizados.
- **Interpretación técnica:** En cada agent_run, se registra una relación con memory_link indicando qué memorias/fragmentos se usaron, su versión, y si fueron útiles (retroalimentación). Esto alimenta métricas de calidad RAG (precisión, cobertura) y permite depurar decisiones del agente.
- **Actor(es):** Sistema (automático).
- **Prioridad:** Media — trazabilidad RAG.
- **Dependencias:** RF-15, RF-17, agent_runs, audit_events.
- **Criterios de aceptación:**
  - Cada ejecución registra los fragmentos RAG utilizados.
  - Se registra versión, fuente, y nivel de confianza de cada fragmento.
  - Es posible reconstruir qué memorias influyeron en una decisión del agente.
  - La retroalimentación (útil/no útil) se registra para mejorar recuperación futura.
- **Casos negativos:**
  - Fragmento usado pero no registrado: pérdida de trazabilidad.
  - Registro de fragmento de otro proyecto: violación de aislamiento.
- **Riesgos:** Volumen de registros memory_link, rendimiento de escritura.
- **Evidencia esperada:** Registros memory_link en BD, consulta de trazabilidad completa de una ejecución.

---

### RF-19

- **ID:** RF-19
- **Descripción original:** El sistema procesará documentos y repositorios mediante trabajos asíncronos, reintentables e idempotentes.
- **Interpretación técnica:** La ingesta de documentos (para RAG) y el análisis de repositorios se ejecutan como jobs en BullMQ (Redis-backed). Cada job es: idempotente (mismo input → mismo resultado, sin duplicar), reintentable (con backoff exponencial), y monitoreable (progreso, errores). Los chunks/embeddings se almacenan referenciando el documento/repo fuente. Jobs separados por proyecto para aislamiento.
- **Actor(es):** Sistema (automático).
- **Prioridad:** Alta — sin esto, el RAG no se alimenta de contenido nuevo.
- **Dependencias:** Redis, BullMQ, ObjectStoragePort, PostgreSQL, pgvector.
- **Criterios de aceptación:**
  - Un documento subido desencadena job de procesamiento.
  - El job extrae texto, crea chunks, genera embeddings.
  - Si el job falla, se reintenta con backoff.
  - El mismo documento procesado dos veces no duplica chunks.
  - El progreso del job es consultable.
  - Jobs de distintos proyectos no interfieren entre sí.
- **Casos negativos:**
  - Documento corrupto: job falla con registro.
  - Worker caído: job se reencola en otro worker.
  - Timeout de procesamiento: job marcado como fallido tras N reintentos.
  - Documento enorme: dividir en sub-jobs.
- **Riesgos:** Acumulación de jobs fallidos, uso excesivo de Redis, embeddings mal generados.
- **Evidencia esperada:** Procesamiento exitoso de documento → chunks en BD con embeddings, prueba de idempotencia, prueba de reintento tras fallo.

---

### RF-20

- **ID:** RF-20
- **Descripción original:** El sistema mantendrá un catálogo de componentes externos con repositorio, licencia, versión o commit, hash, responsable, estado de aprobación y fecha de revisión.
- **Interpretación técnica:** Tabla `component_registry` en PostgreSQL con campos: name, repository_url, license, version_or_commit, hash_checksum, maintainer, approval_status (pending/reviewing/approved/rejected/archived), review_date, vulnerability_status, update_mechanism, rollback_strategy. Cada componente externo (OpenCode, Hermes, Pi, Graphify, codebase-memory-mcp, SkillOpt, agent-skills, modelos, imágenes Docker) se registra antes de usarse en producción.
- **Actor(es):** Administrador (gestiona), Sistema (consulta).
- **Prioridad:** Alta — control de cadena de suministro.
- **Dependencias:** PostgreSQL.
- **Criterios de aceptación:**
  - Cada componente externo tiene un registro con los campos requeridos.
  - Solo componentes con status "approved" pueden usarse en producción.
  - El registro incluye fecha de última revisión y estado de vulnerabilidades.
  - Cambios de versión requieren actualización del registro.
  - El sistema consulta el registro antes de usar un componente.
- **Casos negativos:**
  - Componente no registrado: bloqueado para uso productivo.
  - Componente con vulnerabilidades críticas: alerta y bloqueo.
  - Actualización sin revisión: el registro fuerza el proceso.
- **Riesgos:** Registro desactualizado, falsa sensación de control, bypass del registro.
- **Evidencia esperada:** Registro poblado con componentes del MVP, prueba de bloqueo de componente no aprobado.

---

### RF-21

- **ID:** RF-21
- **Descripción original:** Los administradores podrán importar, habilitar, deshabilitar y versionar skills provenientes de fuentes aprobadas, sin permitir publicación automática en producción.
- **Interpretación técnica:** Catálogo de skills en PostgreSQL. Flujo: (1) Admin importa skill desde fuente aprobada (ej: agent-skills), estado "draft", (2) revisión técnica, (3) prueba en sandbox, (4) aprobación → estado "approved", (5) disponible para tareas según configuración (proyecto, tecnología, rol, tipo de tarea). Cada cambio genera nueva versión. Estados: draft, review, approved, disabled, archived. SkillOpt genera candidatas (nunca modifica productivas).
- **Actor(es):** Administrador, Revisor/Líder técnico.
- **Prioridad:** Alta — gobernanza de skills.
- **Dependencias:** RF-10, sandbox-manager (para prueba de skills), SkillOpt (para generación de candidatas).
- **Criterios de aceptación:**
  - Admin puede importar skill con fuente, versión, licencia.
  - Skill importada queda en estado "draft".
  - Revisión y pruebas son obligatorias antes de "approved".
  - Una skill aprobada puede deshabilitarse sin eliminar.
  - SkillOpt genera candidatas; un humano decide si promoverlas.
  - Usuarios sin rol admin no pueden modificar skills.
- **Casos negativos:**
  - Skill sin revisión intenta usarse en producción: bloqueada.
  - Skill de fuente no aprobada: rechazar importación.
  - Publicación automática desde SkillOpt: bloqueada.
  - Rollback de skill a versión anterior: soportado.
- **Riesgos:** Skill maliciosa aprobada, skill obsoleta que cause errores, falta de revisión rigurosa.
- **Evidencia esperada:** Flujo completo de importación→revisión→aprobación de skill, test de bloqueo de skill no aprobada, registro de versionado.

---

### RF-22

- **ID:** RF-22
- **Descripción original:** El sistema podrá generar y almacenar un grafo Graphify por proyecto, asociado al commit y a las fuentes utilizadas.
- **Interpretación técnica:** Graphify se ejecuta como job batch (graphify-job) sobre un repositorio específico. El grafo resultante (estructuras, relaciones, conceptos) se almacena en ObjectStorage como artefacto versionado, con metadatos en PostgreSQL (commit, timestamp, alcance, fuentes). El grafo se re-genera ante cambios estructurales relevantes. Las relaciones inferidas se marcan como tales. No bloquea el flujo básico si no está disponible.
- **Actor(es):** Sistema (batch), Desarrollador (consulta opcional).
- **Prioridad:** Baja — componente opcional del MVP.
- **Dependencias:** graphify-job, ObjectStoragePort, PostgreSQL, repositorio clonado (read-only).
- **Criterios de aceptación:**
  - Se genera grafo para un repositorio autorizado.
  - El grafo se asocia al commit analizado.
  - Relaciones inferidas se distinguen de relaciones explícitas.
  - El grafo se almacena como artefacto versionado.
  - La indisponibilidad de Graphify no bloquea ejecución de tareas.
- **Casos negativos:**
  - Repositorio vacío: grafo vacío o no generado.
  - Timeout de generación: job falla con registro.
  - Grafo de otro proyecto no es accesible: filtro de aislamiento.
- **Riesgos:** Grafo incorrecto que confunda al agente, costos de procesamiento, información sensible en el grafo.
- **Evidencia esperada:** Grafo generado para repo piloto, metadatos en BD, prueba de no-bloqueo si Graphify falla.

---

### RF-23

- **ID:** RF-23
- **Descripción original:** El agente podrá consultar codebase-memory-mcp mediante MCP únicamente para el repositorio y workspace autorizados.
- **Interpretación técnica:** codebase-memory-mcp se ejecuta como servicio auxiliar, con índice independiente por organización/proyecto/repositorio. Expone herramientas MCP (consulta de símbolos, dependencias, impacto, arquitectura) que el agente invoca via MCP protocol. El índice se monta en modo lectura durante indexación; escritura solo en sandbox de desarrollo. Se invalida/actualiza al cambiar el commit.
- **Actor(es):** Agente IA (consulta via MCP).
- **Prioridad:** Media — mejora calidad de análisis, pero no es crítico.
- **Dependencias:** codebase-memory-mcp service, MCP protocol, sandbox-manager.
- **Criterios de aceptación:**
  - El agente puede consultar símbolos de un archivo específico.
  - El agente puede consultar dependencias de un módulo.
  - Las consultas se limitan al repositorio autorizado.
  - Índices de diferentes proyectos están aislados.
  - El índice se actualiza tras cambios relevantes (nuevo commit en PR mergeado).
- **Casos negativos:**
  - Consulta a repositorio no autorizado: denegada.
  - Índice desactualizado: advertencia en resultado.
  - MCP desconectado: el agente continúa sin esa herramienta.
- **Riesgos:** Fuga de código entre proyectos via índice mal aislado, rendimiento del índice.
- **Evidencia esperada:** Prueba de consulta MCP para repo piloto, test de aislamiento entre proyectos, test de fallback si MCP no disponible.

---

### RF-24

- **ID:** RF-24
- **Descripción original:** Hermes coordinará modelos, skills, tools y memoria respetando las aprobaciones y límites definidos por el backend.
- **Interpretación técnica:** Hermes Agent se integra como adaptador de AgentRuntimePort. Recibe del backend: tarea aprobada, contexto RAG filtrado, skills autorizadas, tools permitidas, límites (tokens, costo, tiempo). Hermes orquesta la ejecución: selecciona modelo via ModelProviderPort, aplica skills, usa tools, consulta memoria/RAG. No puede modificar políticas ni permisos. Registra cada decisión (modelo, tokens, costo, tools usadas).
- **Actor(es):** Hermes Agent (sistema).
- **Prioridad:** Alta — orquestador principal del agente.
- **Dependencias:** AgentRuntimePort, ModelProviderPort, memory-service, skill catalog, backend (autorización).
- **Criterios de aceptación:**
  - Hermes recibe y ejecuta tareas aprobadas por el backend.
  - Hermes respeta límites de tokens, costo y tiempo.
  - Hermes registra modelo usado, tokens, costo, tools invocadas.
  - Hermes se detiene si excede límites o permisos.
  - La indisponibilidad de Hermes desencadena fallback (si está configurado).
- **Casos negativos:**
  - Tarea no aprobada: Hermes no la recibe.
  - Límite de costo excedido: Hermes detiene ejecución.
  - Skill no autorizada para la tarea: no disponible en el contexto de Hermes.
  - Timeout de Hermes: la tarea falla con registro.
- **Riesgos:** Hermes con demasiados permisos, bypass de límites, dependencia de un solo runtime.
- **Evidencia esperada:** Ejecución completa con Hermes → PR, registro de límites respetados, prueba de detención por exceder costo.

---

### RF-25

- **ID:** RF-25
- **Descripción original:** Pi podrá ejecutarse como worker de programación mediante RPC, SDK o CLI en un contenedor efímero y con un único worktree asignado.
- **Interpretación técnica:** Pi Coding Agent como adaptador opcional de AgentRuntimePort (modo worker). Se ejecuta en contenedor efímero del sandbox-manager. Recibe tareas de edición de código via RPC/SDK. Un solo Pi por worktree (lock distribuido). Sin acceso a red externa salvo allowlist, sin credenciales, usuario no-root. Se destruye al finalizar. Hermes y Pi no pueden escribir simultáneamente sobre el mismo worktree.
- **Actor(es):** Pi Coding Agent (sistema).
- **Prioridad:** Media — componente opcional, Hermes puede ejecutar tareas de código por sí mismo.
- **Dependencias:** sandbox-manager, AgentRuntimePort, Redis (locks).
- **Criterios de aceptación:**
  - Pi se ejecuta en contenedor efímero y aislado.
  - Pi recibe y ejecuta tareas de edición de código.
  - El worktree tiene un solo escritor (Pi o Hermes, nunca ambos).
  - Pi se destruye al finalizar la tarea.
  - La indisponibilidad de Pi no bloquea el flujo básico (Hermes puede ejecutar).
- **Casos negativos:**
  - Intento de ejecutar dos Pi sobre el mismo worktree: bloqueado por lock.
  - Pi intenta acceder a red externa no permitida: bloqueado por firewall del sandbox.
  - Timeout de Pi: el sandbox se destruye y la tarea falla.
  - Worktree corrupto tras Pi: se descarta, no afecta al repo original.
- **Riesgos:** Pi con escape del sandbox, concurrencia mal manejada (corrupción de archivos).
- **Evidencia esperada:** Ejecución de Pi en sandbox con lock de worktree, prueba de destrucción post-tarea, test de no-concurrencia.

---

### RF-26

- **ID:** RF-26
- **Descripción original:** SkillOpt generará versiones candidatas de skills mediante evaluaciones offline; la publicación requerirá evidencia, pull request y aprobación humana.
- **Interpretación técnica:** SkillOpt se ejecuta como job batch offline (skillopt-job) sin credenciales productivas. Toma skills existentes, las optimiza mediante ciclos de ejecución/evaluación, y produce versiones candidatas con evidencia de mejora (métricas de validación). Estas candidatas se publican como propuesta de cambio (PR interno en el catálogo de skills), requiriendo revisión humana, evidencia, y aprobación explícita antes de llegar a producción.
- **Actor(es):** Sistema (batch), Administrador/Revisor (aprueba/rechaza).
- **Prioridad:** Baja — optimización futura, no requerido para MVP.
- **Dependencias:** skillopt-job, skill catalog, sandbox (entorno de evaluación).
- **Criterios de aceptación:**
  - SkillOpt ejecuta ciclos de optimización sobre skills existentes.
  - Genera skill candidata con evidencia de mejora.
  - La candidata NO modifica skills productivas automáticamente.
  - Publicación requiere PR + revisión + aprobación humana.
  - Datos de entrenamiento/validación están separados.
  - SkillOpt no tiene acceso a credenciales productivas.
- **Casos negativos:**
  - SkillOpt intenta modificar skill productiva: bloqueado.
  - Candidata empeora métricas: detectado en validación.
  - SkillOpt usa datos con secretos: debe estar anonimizado previamente.
  - Timeout de optimización: job falla con registro parcial.
- **Riesgos:** Overfitting de skills a datos de validación, skill optimizada con sesgos, uso accidental de datos sensibles.
- **Evidencia esperada:** Job de SkillOpt generando candidata, PR de skill candidata, test de bloqueo de modificación directa.

---

### RF-27

- **ID:** RF-27
- **Descripción original:** La plataforma creará, supervisará y eliminará contenedores de tarea, conservando trazas y artefactos autorizados sin mantener credenciales en el workspace.
- **Interpretación técnica:** sandbox-manager como servicio que encapsula Docker API. Por cada tarea: crea contenedor efímero con límites (CPU, memoria, disco, procesos, tiempo, archivos, líneas), usuario no-root, filesystem readonly salvo workspace, red restringida (allowlist), sin socket Docker del host. Supervisa ejecución (health, uso de recursos, timeout). Al finalizar (éxito o fallo): destruye contenedor y workspace, conserva commits/logs/pruebas/artefactos autorizados en ObjectStorage, elimina credenciales/tokens.
- **Actor(es):** Sistema (sandbox-manager).
- **Prioridad:** Crítica — seguridad de ejecución.
- **Dependencias:** Docker, sandbox-manager, ObjectStoragePort, Redis.
- **Criterios de aceptación:**
  - Cada tarea se ejecuta en su propio contenedor efímero.
  - El contenedor tiene límites de recursos (CPU, RAM, disco, tiempo).
  - El contenedor no tiene acceso a la red del host.
  - El contenedor se destruye completamente al finalizar.
  - No hay credenciales ni tokens en el workspace post-ejecución.
  - Artefactos autorizados (resultados de pruebas, logs) se conservan.
- **Casos negativos:**
  - Timeout del contenedor: destruir y marcar tarea como fallida.
  - Exceso de memoria/disco: detener contenedor.
  - Intento de acceder a socket Docker desde el contenedor: no montado.
  - Contenedor no se destruye (error del manager): job de limpieza periódica.
- **Riesgos:** Escape de contenedor, DoS por consumo de recursos, credenciales residuales.
- **Evidencia esperada:** Contenedor creado/destruido para tarea, logs de límites aplicados, test de no persistencia de credenciales.

---

## Requerimientos No Funcionales (RNF-01 a RNF-17)

---

### RNF-01

- **ID:** RNF-01
- **Descripción original:** Seguridad: principio de mínimo privilegio, cifrado y gestión segura de secretos.
- **Interpretación técnica:** Todo componente (backend, agentes, sandboxes, GitHub App) opera con el mínimo privilegio necesario. Datos en tránsito: TLS. Datos en reposo: cifrado en PostgreSQL, Storage. Secretos: SecretManagerPort (archivos .env en dev, Vault en staging). Nunca en logs, prompts, frontend, repositorios, o workspaces. Rotación y revocación implementadas.
- **Actor(es):** Sistema (infraestructura transversal).
- **Prioridad:** Crítica.
- **Dependencias:** SecretManagerPort, TLS, PostgreSQL encryption, GitHub App permissions.
- **Criterios de aceptación:** Mínimo privilegio verificable en cada componente; secretos nunca expuestos en logs o prompts; cifrado en tránsito y reposo; rotación de secretos funcional.
- **Casos negativos:** Secretos en logs sin redactar, token con más permisos de los necesarios, cifrado ausente en conexiones internas.
- **Riesgos:** Fuga de secretos, escalamiento de privilegios, acceso no autorizado a datos.
- **Evidencia esperada:** Auditoría de permisos de GitHub App, test de redacción de secretos en logs, verificación TLS, escaneo Gitleaks.

---

### RNF-02

- **ID:** RNF-02
- **Descripción original:** Trazabilidad: cada acción deberá asociarse a una tarea, usuario e identidad técnica.
- **Interpretación técnica:** Toda operación registra: correlation_id, task_id, run_id, user_id, organization_id, project_id, timestamp. Trazas distribuidas via OpenTelemetry conectan todos los servicios. Logs en JSON estructurado (Pino) incluyen estos IDs.
- **Actor(es):** Sistema (transversal).
- **Prioridad:** Alta.
- **Dependencias:** OpenTelemetry, Pino, PostgreSQL (audit_events), correlation_id propagation.
- **Criterios de aceptación:** Cada operación trazable desde solicitud hasta PR; correlation_id único por flujo completo; posibilidad de reconstruir cadena de eventos.
- **Casos negativos:** correlation_id ausente o incorrecto; traza rota entre servicios.
- **Riesgos:** Trazabilidad incompleta, imposibilidad de auditar incidentes.
- **Evidencia esperada:** Traza OpenTelemetry completa de una tarea, logs con correlation_id consistente.

---

### RNF-03

- **ID:** RNF-03
- **Descripción original:** Disponibilidad: reintentos y manejo de errores sin duplicar commits o pull requests.
- **Interpretación técnica:** Idempotencia en operaciones críticas (crear PR, crear commit, enviar job). Reintentos con backoff exponencial para llamadas a APIs externas (GitHub, proveedores IA). Deduplicación basada en task_id. Colas BullMQ con reintentos configurables y dead-letter queue. Worker caído → job se reencola.
- **Actor(es):** Sistema.
- **Prioridad:** Alta.
- **Dependencias:** BullMQ, Redis, idempotency keys.
- **Criterios de aceptación:** Fallo de API externa no duplica efectos; job fallido se reintenta; máximo N reintentos antes de dead-letter; worker caído no pierde jobs.
- **Casos negativos:** PR duplicado por reintento, commit duplicado, job procesado dos veces.
- **Riesgos:** Duplicación de PRs/commits, pérdida de jobs.
- **Evidencia esperada:** Prueba de idempotencia de PR, test de reintento de job, test de caída de worker.

---

### RNF-04

- **ID:** RNF-04
- **Descripción original:** Escalabilidad: ejecución por trabajos y sandboxes independientes.
- **Interpretación técnica:** Cada tarea es un job independiente. Sandboxes son contenedores efímeros aislados. Workers escalan horizontalmente (múltiples instancias de agent-worker/pi-worker). Colas BullMQ distribuyen trabajo. Redis coordina locks y estado. PostgreSQL maneja concurrencia.
- **Actor(es):** Sistema.
- **Prioridad:** Media — MVP es de baja concurrencia.
- **Dependencias:** BullMQ, Redis, Docker, sandbox-manager.
- **Criterios de aceptación:** Múltiples tareas pueden ejecutarse en paralelo sin interferencia; workers adicionales pueden agregarse sin cambios de código; sandboxes no comparten estado.
- **Casos negativos:** Contención de locks, workers sobrecargados, recursos insuficientes del host.
- **Riesgos:** Degradación bajo carga, deadlocks, contención de BD.
- **Evidencia esperada:** Prueba de concurrencia (N tareas simultáneas), test de escalado de workers.

---

### RNF-05

- **ID:** RNF-05
- **Descripción original:** Mantenibilidad: capa desacoplada de proveedores y configuración por ambiente.
- **Interpretación técnica:** Puertos/adaptadores para: ModelProviderPort, AgentRuntimePort, ObjectStoragePort, GitHubPort, SecretManagerPort. Cada proveedor externo detrás de una interfaz. Configuración por ambiente (local/test/staging) via variables de entorno + archivos de configuración. Cambiar de proveedor no requiere modificar lógica de negocio.
- **Actor(es):** Arquitectura del sistema.
- **Prioridad:** Alta — requisito contractual.
- **Dependencias:** Patrón de puertos/adaptadores, configuración por ambiente.
- **Criterios de aceptación:** Cambiar de OpenRouter a proveedor directo no requiere cambios en lógica de negocio; nuevo adaptador de storage (MinIO→S3) es intercambiable; configuración de ambiente no está en código fuente.
- **Casos negativos:** Acoplamiento accidental a un proveedor, configuración hardcodeada.
- **Riesgos:** Interfaces mal diseñadas que requieran refactor, leaky abstractions.
- **Evidencia esperada:** Prueba de cambio de adaptador sin modificar lógica de negocio; cobertura de interfaces con tests de contrato.

---

### RNF-06

- **ID:** RNF-06
- **Descripción original:** Usabilidad: estados claros, explicación de errores y confirmación de acciones sensibles.
- **Interpretación técnica:** UI muestra estados de cada entidad (requerimiento: draft/review/approved/rejected; tarea: queued/running/validating/success/failed; PR: open/in_review/approved/merged/closed). Errores muestran mensaje descriptivo + acción sugerida. Acciones sensibles (aprobar requerimiento, ejecutar tarea, eliminar memoria) requieren confirmación explícita. Notificaciones via SSE/WebSocket para cambios de estado.
- **Actor(es):** Todos los roles (experiencia de usuario).
- **Prioridad:** Media.
- **Dependencias:** Frontend (Next.js), SSE/WebSocket, estados de entidades.
- **Criterios de aceptación:** Estados visibles y actualizados en tiempo real; errores incluyen qué pasó y qué hacer; acciones destructivas tienen confirmación; loading states en operaciones asíncronas.
- **Casos negativos:** Error genérico "Algo salió mal", acción destructiva sin confirmación, estado desactualizado.
- **Riesgos:** Usuario no entiende qué hacer ante error, falsa sensación de control.
- **Evidencia esperada:** Screenshots de estados, test de mensajes de error, test de confirmación de acciones.

---

### RNF-07

- **ID:** RNF-07
- **Descripción original:** Observabilidad: métricas de latencia, costos, tokens, errores, pruebas y éxito de tareas.
- **Interpretación técnica:** OpenTelemetry para métricas y trazas. Prometheus-compatible metrics endpoint. Métricas mínimas: latencia de APIs, tokens consumidos por tarea/proveedor/modelo, costo acumulado por org/proyecto/período, tasa de errores, tasa de éxito de tareas, duración de sandbox, reintentos, fallbacks, recuperaciones RAG, incidentes de permisos. Dashboards en Grafana. Logs en JSON estructurado (Pino).
- **Actor(es):** Sistema, Administrador (consulta).
- **Prioridad:** Alta.
- **Dependencias:** OpenTelemetry, Prometheus, Grafana, Pino.
- **Criterios de aceptación:** Métricas exportables a Prometheus; dashboard con métricas clave; trazas distribuidas para flujo completo de tarea; logs en JSON estructurado con correlation_id.
- **Casos negativos:** Métricas no disponibles, trazas incompletas, logs sin estructura.
- **Riesgos:** Ceguera operacional, imposibilidad de detectar anomalías.
- **Evidencia esperada:** Endpoint de métricas funcional, dashboard en Grafana, traza de ejemplo.

---

### RNF-08

- **ID:** RNF-08
- **Descripción original:** Aislamiento: ninguna consulta vectorial o textual podrá devolver datos de otro proyecto no autorizado.
- **Interpretación técnica:** RLS en PostgreSQL con policies por organization_id, project_id. Índices pgvector filtrados por proyecto (partitioning lógico o filtrado en query). Filtros de autorización se aplican ANTES de la similitud vectorial, no después. Pruebas automáticas intentan acceder a datos de otros proyectos/organizaciones.
- **Actor(es):** Sistema.
- **Prioridad:** Crítica.
- **Dependencias:** PostgreSQL RLS, pgvector, filtros en memory-service.
- **Criterios de aceptación:** Búsqueda vectorial en proyecto A nunca devuelve resultados de proyecto B; RLS validado con pruebas; filtros de autorización preceden a similitud.
- **Casos negativos:** Similitud vectorial sin filtro previo, RLS desactivado, índice compartido entre proyectos.
- **Riesgos:** Fuga de datos entre proyectos via embeddings, error de configuración RLS.
- **Evidencia esperada:** Prueba de búsqueda vectorial con filtros de proyecto, test de intento de acceso cruzado.

---

### RNF-09

- **ID:** RNF-09
- **Descripción original:** Recuperación: deberán medirse precisión, cobertura, latencia, costo y utilidad de los fragmentos recuperados.
- **Interpretación técnica:** Métricas de calidad RAG registradas por cada recuperación: precisión (fragmentos útiles / total recuperados), cobertura (fragmentos útiles recuperados / fragmentos útiles existentes), MRR (Mean Reciprocal Rank), latencia de búsqueda, costo de embeddings. Retroalimentación del agente/usuario (útil/no útil) alimenta mejora continua.
- **Actor(es):** Sistema, Administrador (dashboard de calidad).
- **Prioridad:** Media — mejora continua.
- **Dependencias:** RAG pipeline, métricas, memory-service.
- **Criterios de aceptación:** Métricas de precisión/cobertura/latencia disponibles; dashboard muestra evolución; fragmentos con baja utilidad se degradan/purgan.
- **Riesgos:** Métricas incorrectas que lleven a malas decisiones de optimización.
- **Evidencia esperada:** Dashboard de calidad RAG, registros de retroalimentación.

---

### RNF-10

- **ID:** RNF-10
- **Descripción original:** Durabilidad: la pérdida de un worker, caché o sandbox no deberá eliminar el estado confirmado ni duplicar efectos.
- **Interpretación técnica:** Estado confirmado (requerimientos aprobados, PRs creados, commits en GitHub) persiste en PostgreSQL y GitHub, no depende de workers ni sandboxes. Jobs en BullMQ son persistentes (Redis con persistencia). Idempotencia previene duplicación. Dead-letter queue para jobs fallidos. Backups de PostgreSQL con restauración probada. Caché (Redis) es efímera; pérdida solo causa recomputación, no pérdida de datos.
- **Actor(es):** Sistema.
- **Prioridad:** Alta.
- **Dependencias:** PostgreSQL, BullMQ, Redis persistence, backup/restore.
- **Criterios de aceptación:** Worker muerto no pierde jobs; sandbox destruido no afecta commits/PRs; Redis reiniciado no afecta estado confirmado; backups funcionales.
- **Casos negativos:** Job en memoria sin confirmar antes de crash, backup corrupto.
- **Riesgos:** Pérdida de jobs en cola, backup no restaurable.
- **Evidencia esperada:** Prueba de kill de worker y reencolado, test de destrucción de sandbox con preservación de PR, test de backup/restore.

---

### RNF-11

- **ID:** RNF-11
- **Descripción original:** Portabilidad: embeddings, metadatos y memorias deberán poder exportarse sin depender de Supabase o de un proveedor de IA.
- **Interpretación técnica:** Formato de exportación estándar (JSON/JSONL para memorias, numpy/parquet para embeddings). Scripts de exportación/importación independientes de Supabase. Las interfaces de proveedor (ModelProviderPort, ObjectStoragePort) permiten migración sin cambiar lógica. pgvector es extensión PostgreSQL estándar, no específica de Supabase.
- **Actor(es):** Administrador.
- **Prioridad:** Media.
- **Dependencias:** Puertos/adaptadores desacoplados, scripts de exportación.
- **Criterios de aceptación:** Embeddings exportables a formato estándar; memorias exportables a JSON; migración de Supabase a PostgreSQL autohospedado es posible con procedimiento documentado.
- **Riesgos:** Formato de exportación no documentado, dependencia oculta de Supabase.
- **Evidencia esperada:** Script de exportación funcional, prueba de importación en PostgreSQL vanilla.

---

### RNF-12

- **ID:** RNF-12
- **Descripción original:** Aislamiento: cada tarea deberá ejecutarse con límites de recursos, red restringida y separación de volúmenes por proyecto.
- **Interpretación técnica:** Contenedores Docker con: CPU limit, memory limit, disk limit, process limit, timeout, max files, max lines. Red: sin acceso a internet por defecto, allowlist de destinos (npm registry, GitHub API). Volúmenes: workspace efímero por tarea, índices/volúmenes separados por proyecto. Sin socket Docker del host.
- **Actor(es):** Sistema (sandbox-manager).
- **Prioridad:** Crítica.
- **Dependencias:** Docker resource limits, sandbox-manager, network policies.
- **Criterios de aceptación:** Contenedor con límites aplicados y verificables; red restringida (solo allowlist); volúmenes no compartidos entre proyectos; sin acceso a socket Docker.
- **Riesgos:** Escape de contenedor, límites mal configurados, red con acceso indebido.
- **Evidencia esperada:** Inspección de configuración de contenedor, test de límites (intento de exceder), test de conectividad de red.

---

### RNF-13

- **ID:** RNF-13
- **Descripción original:** Cadena de suministro: dependencias e imágenes deberán fijarse, escanearse, inventariarse mediante SBOM y revisarse por licencia.
- **Interpretación técnica:** Imágenes Docker fijadas por digest (no tags flotantes). Dependencias npm con lockfile (pnpm-lock.yaml). Semgrep (análisis estático), Gitleaks (secretos), Trivy (vulnerabilidades en imágenes), Syft (SBOM), Grype (análisis de SBOM). Licencias revisadas (allowlist/denylist). Hallazgos críticos bloquean build/PR. SECURITY.md con proceso de reporte.
- **Actor(es):** Sistema (CI/CD).
- **Prioridad:** Alta.
- **Dependencias:** CI/CD (GitHub Actions), Semgrep, Gitleaks, Trivy, Syft, Grype.
- **Criterios de aceptación:** Lockfile versionado en repo; imágenes con digest, no latest; SBOM generado por build; vulnerabilidades críticas bloquean; licencias prohibidas detectadas.
- **Riesgos:** Vulnerabilidad no detectada, dependencia maliciosa, licencia incompatible.
- **Evidencia esperada:** SBOM de build, reporte de Trivy limpio, bloqueo por hallazgo crítico.

---

### RNF-14

- **ID:** RNF-14
- **Descripción original:** Reproducibilidad: cada ejecución registrará versiones de modelo, skills, repositorios, imágenes, herramientas y configuración.
- **Interpretación técnica:** En agent_run se registra snapshot de: modelo (provider + model_name + version), skills (ids + version), repositorio (commit SHA base), imagen Docker (digest), herramientas usadas (ids + version), configuración del sandbox. Con esta información, cualquier ejecución es reproducible (o al menos, auditable en su contexto exacto).
- **Actor(es):** Sistema.
- **Prioridad:** Alta.
- **Dependencias:** agent_runs, component_registry, audit_events.
- **Criterios de aceptación:** Cada ejecución tiene registro completo de versiones; es posible determinar qué versiones produjeron un resultado específico; rollback a configuración anterior es posible.
- **Riesgos:** Versionado incompleto, imposibilidad de reproducir bugs.
- **Evidencia esperada:** Registro de ejecución con todas las versiones, verificación de consistencia.

---

### RNF-15

- **ID:** RNF-15
- **Descripción original:** Concurrencia: Hermes y Pi no podrán escribir simultáneamente sobre el mismo worktree ni compartir credenciales entre tareas.
- **Interpretación técnica:** Lock distribuido en Redis por worktree (key: `worktree:{repo}:{branch}`) con TTL. Un solo escritor (Hermes O Pi) adquiere el lock al iniciar. Si el lock está tomado, la tarea espera o falla. Cada tarea tiene sus propias credenciales efímeras (token de GitHub temporal), nunca compartidas.
- **Actor(es):** Sistema.
- **Prioridad:** Alta.
- **Dependencias:** Redis locks, sandbox-manager, GitHub token issuance.
- **Criterios de aceptación:** Lock se adquiere exclusivamente; segundo escritor es rechazado; lock se libera al finalizar (éxito/fallo); tokens no se comparten entre tareas.
- **Riesgos:** Deadlock si lock no se libera, race condition en adquisición.
- **Evidencia esperada:** Prueba de lock exclusivo, test de liberación post-fallo, test de tokens independientes.

---

### RNF-16

- **ID:** RNF-16
- **Descripción original:** Resiliencia: la indisponibilidad de Graphify, SkillOpt o Pi no deberá impedir el flujo básico cuando exista un modo alternativo aprobado.
- **Interpretación técnica:** Cada componente opcional tiene un circuit breaker o verificación de disponibilidad. Si no responde: Graphify → el agente trabaja sin grafo; SkillOpt → sin generación de candidatas; Pi → Hermes ejecuta las tareas de código. El backend registra la degradación pero no bloquea la tarea. Componentes obligatorios (Hermes, PostgreSQL, Redis, GitHub App) sí bloquean si fallan.
- **Actor(es):** Sistema.
- **Prioridad:** Alta — regla innegociable.
- **Dependencias:** Circuit breaker / health checks para cada servicio opcional.
- **Criterios de aceptación:** Tarea se completa sin Graphify; tarea se completa sin Pi; flujo básico no bloqueado por SkillOpt inactivo.
- **Riesgos:** Degradación silenciosa que afecte calidad; dependencia oculta que realmente es obligatoria.
- **Evidencia esperada:** Prueba de tarea exitosa con Graphify down, con Pi down, con SkillOpt down.

---

### RNF-17

- **ID:** RNF-17
- **Descripción original:** Privacidad: los datos usados para optimizar skills deberán anonimizarse, clasificarse y excluir secretos, código restringido y datos de clientes no autorizados.
- **Interpretación técnica:** Pipeline de anonimización previo a SkillOpt: eliminar secretos (Gitleaks), redactar PII, excluir código de repositorios no autorizados, aplicar clasificación de datos (público/interno/confidencial/restringido). Solo datos "interno" o inferior llegan a SkillOpt. El proceso se ejecuta en contenedor sin credenciales productivas.
- **Actor(es):** Sistema (skillopt-job).
- **Prioridad:** Media — aplica solo cuando SkillOpt se active.
- **Dependencias:** Gitleaks, pipeline de anonimización, data classification.
- **Criterios de aceptación:** Datos pasan por pipeline de anonimización antes de SkillOpt; secretos detectados son redactados; código restringido es excluido; PII es anonimizado.
- **Riesgos:** Anonimización insuficiente, dato sensible que pasa el filtro, fuga en skill candidata.
- **Evidencia esperada:** Pipeline de anonimización con verificación Gitleaks, test de exclusión de datos clasificados.

---

## Prioridades consolidadas

| Prioridad | Cantidad | RF | RNF |
|---|---|---|---|
| Crítica | 8 | RF-01, RF-06, RF-08, RF-09, RF-27 | RNF-01, RNF-08, RNF-12 |
| Alta | 25 | RF-02, RF-03, RF-05, RF-07, RF-10, RF-11, RF-13, RF-14, RF-15, RF-17, RF-19, RF-20, RF-21, RF-24 | RNF-02, RNF-03, RNF-05, RNF-07, RNF-10, RNF-13, RNF-14, RNF-15, RNF-16 |
| Media | 8 | RF-04, RF-12, RF-16, RF-18, RF-23, RF-25 | RNF-04, RNF-06, RNF-09, RNF-11, RNF-17 |
| Baja | 2 | RF-22, RF-26 | — |

---

## Resumen de riesgos principales

| Riesgo | RF/RNF afectados | Mitigación |
|---|---|---|
| Fuga de datos entre proyectos | RF-15, RF-17, RNF-08 | RLS + filtros previos + pruebas automáticas |
| Prompt injection via documentos | RF-02, RF-03 | Contenido marcado como no confiable + sandbox |
| Escape de sandbox | RF-06, RF-27, RNF-12 | Usuario no-root, sin privileged, red restringida, gVisor futuro |
| Exposición de secretos | RF-01, RNF-01 | SecretManagerPort, redacción en logs, Gitleaks |
| Dependencia de proveedor IA | RF-03, RNF-05 | ModelProviderPort con múltiples adaptadores |
| PR duplicado | RF-08, RNF-03 | Idempotencia por task_id |
| Concurrencia sobre worktree | RF-06, RF-25, RNF-15 | Lock distribuido en Redis |
| Supply chain (dependencias) | RF-20, RNF-13 | Lockfile, SBOM, Trivy, revisión de licencias |
| Costos descontrolados | RF-10, RF-24 | Presupuestos, límites, métricas, alertas |
| Alucinación del modelo | RF-03, RF-14 | Requerimiento editable, revisión humana, PR revisable |

---

_Fin del catálogo. Total: 27 RF, 17 RNF._
