# PROPUESTA

## Plataforma interna de desarrollo asistido por inteligencia artificial

Chatbot multimodal para convertir solicitudes en requerimientos, modificar proyectos existentes o crear soluciones desde cero en GitHub, entregando pull requests listos para revisión.

![Ilustración de portada: issue 124, analizar, modificar, probar y pull request listo para revisión](media/image1.png)

**Preparado para:** Inversiones de Ingeniería S.A. de C.V.

**Preparado por:** Francisco Chacón

Fecha: julio de 2026

# 01 Resumen

Propuesta inicial para validación de alcance, seguridad y prioridades.

Se propone desarrollar una plataforma interna de ingeniería asistida por inteligencia artificial. La solución permitirá que clientes y personal de la empresa expresen necesidades en lenguaje cotidiano mediante texto, audio, imágenes o documentos; posteriormente, el sistema transformará esa información en requerimientos formales y, cuando exista autorización, podrá implementar cambios en proyectos existentes o iniciar nuevas soluciones desde cero en repositorios de GitHub.

El componente de desarrollo operará como un agente supervisado: analizará un repositorio existente o una base autorizada para un proyecto nuevo, trabajará en ramas independientes, modificará o generará archivos, ejecutará validaciones y abrirá pull requests. El agente no deberá fusionar cambios directamente en las ramas protegidas ni desplegar a producción.

> **✓ Decisión de diseño principal**
>
> Todo cambio generado por la inteligencia artificial deberá terminar en un pull request sujeto a pruebas automáticas y revisión humana. La IA propone y ejecuta; el equipo decide si se aprueba y se integra.

| Multimodal | Por roles | PR obligatorio | Proveedor abierto |
|---|---|---|---|
| Texto, audio, imágenes y documentos | Cliente, analista, desarrollador y administrador | Sin cambios directos a main | API/modelo intercambiable |

## Resultado esperado

- Reducir el tiempo invertido en convertir solicitudes informales en requerimientos claros y verificables.
- Acelerar tareas de desarrollo, documentación, pruebas, corrección de errores, creación de funcionalidades y construcción inicial de sistemas.
- Mantener control humano, trazabilidad y seguridad sobre cada modificación realizada en los proyectos.
- Evitar dependencia temprana de un único proveedor de inteligencia artificial mediante una arquitectura desacoplada.

# 02 Visión y alcance de la solución

## Visión

La plataforma funcionará como un punto único de interacción entre clientes, analistas y desarrolladores. Su objetivo no es reemplazar el proceso de ingeniería, sino automatizar partes de bajo valor operativo y ofrecer asistencia técnica controlada durante todo el ciclo de vida: desde el mantenimiento de sistemas existentes hasta la creación progresiva de nuevas soluciones.

## Alcance propuesto para la primera versión

| **Incluido en el MVP**                                                                                                | **Fuera del alcance inicial**                                                                                                            |
|-----------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------|
| Chat con carga de texto, audio, imágenes y documentos.                                                                | Despliegues automáticos a producción.                                                                                                    |
| Conversión de lenguaje cotidiano a requerimientos formales.                                                           | Fusión automática de pull requests.                                                                                                      |
| Creación y consulta de issues vinculados al requerimiento.                                                            | Acceso irrestricto a cualquier repositorio.                                                                                              |
| Selección de repositorios previamente autorizados.                                                                    | Ejecución libre de scripts aportados por cualquier usuario.                                                                              |
| Generación de ramas, commits y pull requests.                                                                         | Garantía de que todo cambio será correcto sin revisión.                                                                                  |
| Historial, roles, ajustes de interfaz y auditoría.                                                                    | Sustitución de controles de calidad, seguridad o aprobación humana.                                                                      |
| Inicio de sistemas, módulos, APIs o aplicaciones desde cero en repositorios nuevos, vacíos o previamente autorizados. | Construcción y despliegue autónomo de un sistema empresarial completo sin revisiones, decisiones de arquitectura ni entregas por etapas. |

## Creación de sistemas desde cero

Además de corregir errores o modificar sistemas existentes, el agente podrá iniciar aplicaciones, servicios, módulos o prototipos desde cero. A partir de un requerimiento aprobado, podrá proponer una arquitectura inicial y generar la estructura base, frontend, backend, modelos de datos, APIs, pruebas, documentación y configuración de integración continua, según las tecnologías y plantillas autorizadas por la empresa.

Los sistemas de mayor alcance se dividirán en épicas, historias o incrementos. Cada parte se desarrollará en una rama y se entregará mediante uno o varios pull requests. La creación de repositorios, la aprobación de arquitectura, el uso de infraestructura, el manejo de secretos y el despliegue permanecerán sujetos a permisos y revisión humana.

> **→ Enfoque recomendado**
>
> Construir primero un MVP controlado y medible. Una vez validada la calidad de los requerimientos y de los pull requests, ampliar autonomía, número de repositorios, skills y proveedores.

# 03 Objetivos

## Objetivo general

Diseñar e implementar una plataforma interna que transforme solicitudes multimodales en requerimientos de software y permita a un agente de IA realizar modificaciones controladas o construir nuevas soluciones en repositorios de GitHub, entregando siempre los cambios mediante pull requests revisables.

## Objetivos específicos

- Formalizar solicitudes de clientes con descripción, alcance, criterios de aceptación, prioridad y evidencias adjuntas.
- Permitir que el agente construya la base de nuevos sistemas, módulos o servicios a partir de requerimientos aprobados, arquitectura definida y plantillas autorizadas.
- Separar claramente las capacidades disponibles para clientes, personal técnico y administradores.
- Permitir que el agente comprenda instrucciones del proyecto, convenciones de código y documentación interna.
- Ejecutar cambios en ambientes aislados y limitar permisos sobre GitHub al mínimo necesario.
- Automatizar pruebas, lint, compilación y análisis básico de seguridad antes de abrir el pull request.
- Registrar conversaciones, acciones, archivos utilizados, costos, resultados y aprobaciones.
- Mantener opcional el proveedor de modelos y la estrategia de API Key.

# 04 Usuarios, roles y permisos

Los permisos deberán validarse en el backend. Ocultar opciones en el frontend no será considerado un control de seguridad suficiente.

| **Rol**                 | **Responsabilidades principales**                                                      | **Acceso a código**                     |
|-------------------------|----------------------------------------------------------------------------------------|-----------------------------------------|
| Cliente                 | Crear solicitudes, adjuntar evidencias, responder aclaraciones y consultar estado.     | Ninguno.                                |
| Analista                | Revisar, corregir, priorizar y aprobar requerimientos antes de enviarlos a desarrollo. | Lectura opcional, según política.       |
| Desarrollador           | Solicitar implementación, revisar cambios, comentar y pedir correcciones al agente.    | Repositorios autorizados.               |
| Revisor / Líder técnico | Aprobar o rechazar pull requests y validar calidad, seguridad y arquitectura.          | Lectura y aprobación; merge humano.     |
| Administrador           | Gestionar usuarios, roles, repositorios, proveedores, límites, skills y auditoría.     | Configuración, no necesariamente merge. |
| Agente IA               | Analizar, modificar, probar, documentar, crear commits y abrir pull requests.          | Permisos mínimos y sin merge.           |

# 05 Flujo operativo propuesto

![Flujo operativo: solicitud, formalización, aprobación, implementación, validación y pull request](media/image2.png)

## Detalle del flujo

**1. Recepción de la solicitud**. El cliente describe la necesidad en lenguaje cotidiano y puede adjuntar audios, capturas, documentos, logs o archivos permitidos.

**2. Formalización asistida**. La IA identifica objetivo, contexto, reglas, restricciones, criterios de aceptación, dudas y evidencias. El resultado se presenta para corrección.

**3. Aprobación interna**. Un analista o responsable confirma que el requerimiento es suficiente y autoriza su envío al equipo técnico.

**4. Ejecución controlada. El desarrollador selecciona un repositorio existente, un repositorio vacío o una plantilla autorizada. El agente crea una rama, analiza el contexto y realiza los cambios o genera la base del nuevo sistema dentro de un sandbox.**

**5. Validación automática**. Se ejecutan pruebas, lint, compilación, validaciones de tipos y controles de seguridad configurados para el repositorio.

**6. Entrega y revisión**. El agente abre un pull request con resumen, archivos modificados, pruebas ejecutadas, riesgos y pasos de validación. Una persona revisa y decide.

> **! Regla de control**
>
> Si las pruebas fallan, existe ambigüedad o la tarea excede los permisos asignados, el agente deberá detenerse, registrar el motivo y solicitar intervención del equipo.

# 06 Módulos funcionales

| **Módulo**                | **Capacidades principales**                                                                                                                                                                                                 |
|---------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Chat multimodal           | Conversaciones con texto, audio, imágenes y documentos; vista previa de adjuntos y estado de procesamiento.                                                                                                                 |
| Gestión de requerimientos | Plantillas, criterios de aceptación, prioridad, impacto, dependencias, preguntas pendientes y vínculo con issues.                                                                                                           |
| Agente de desarrollo      | Lectura de proyectos existentes; planificación y edición de archivos; creación de sistemas, módulos, APIs o interfaces desde cero; ejecución de comandos permitidos, pruebas, documentación y preparación de pull requests. |
| Integración con GitHub    | Repositorios autorizados, ramas, commits, issues, pull requests, comentarios y estados de CI.                                                                                                                               |
| Skills                    | Instrucciones reutilizables para tecnologías, estándares, tareas y procesos; con versión, permisos, revisión y publicación.                                                                                                 |
| Historial y auditoría     | Conversaciones, acciones, aprobaciones, costos, errores, archivos usados, commits y resultados.                                                                                                                             |
| Administración            | Usuarios, roles, repositorios, proveedores, modelos, límites, políticas, claves y retención de datos.                                                                                                                       |
| Experiencia de usuario    | Diseño responsive, modo claro/oscuro, búsqueda, filtros, notificaciones y estados de ejecución.                                                                                                                             |

# 07 Estrategia de modelos, API Keys y pruebas

## Principio: proveedor intercambiable

La plataforma no deberá quedar acoplada a una API Key o proveedor específico. Se recomienda implementar una capa de proveedores que permita seleccionar el modelo y el mecanismo de autenticación por ambiente, proyecto, tarea o política de costos.

| **Componente**               | **Uso propuesto en pruebas**                                                                             | **Consideración**                                                                                      |
|------------------------------|----------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|
| OpenCode                     | Agente de programación para analizar proyectos y ejecutar tareas de desarrollo en un entorno controlado. | Debe ejecutarse con permisos y comandos limitados, preferiblemente dentro de un sandbox.               |
| OpenRouter                   | Gateway para probar diferentes modelos mediante una interfaz unificada.                                  | Permite comparar calidad, costo, latencia y disponibilidad sin acoplar la aplicación a un solo modelo. |
| Proveedor directo (opcional) | Conexión futura a APIs específicas cuando convenga por funciones, costo, privacidad o soporte.           | La selección se realizará después de las pruebas técnicas y comerciales.                               |
| Modelos locales (opcional)   | Alternativa para información sensible o escenarios sin salida a internet.                                | Requiere infraestructura, evaluación de capacidad y mantenimiento propio.                              |

> **🔒 Manejo de claves**
>
> Las API Keys, tokens de GitHub y demás secretos deberán almacenarse únicamente en el backend o en un gestor de secretos. Nunca deberán exponerse en el navegador, repositorio o historial de conversación.

## Criterios para seleccionar proveedor o modelo

- Calidad de generación de requerimientos y cambios de código.
- Compatibilidad con herramientas, archivos, imágenes y contexto amplio.
- Costo por tarea y límites de uso.
- Latencia, disponibilidad y mecanismos de fallback.
- Políticas de privacidad, retención y uso de datos.
- Capacidad de observabilidad, control y auditoría.
- Facilidad para cambiar de proveedor sin modificar el frontend ni la lógica de negocio.

# 08 Arquitectura de alto nivel

![Arquitectura de alto nivel: experiencia, plataforma, ejecución y servicios](media/image3.png)

## Componentes

- Frontend web: portal del cliente, portal interno y administración.
- Backend / API propia: autenticación, roles, conversaciones, requerimientos, archivos, políticas y auditoría.
- Orquestador de IA: selección de modelo, contexto, skills, herramientas, aprobaciones y límites.
- Sandbox de ejecución: espacio temporal por tarea para clonar, modificar, probar y descartar el proyecto.
- Integración con GitHub: preferiblemente mediante una GitHub App instalada solo en repositorios autorizados.
- Persistencia: base de datos, almacenamiento de archivos, cola de trabajos, logs y métricas.
- CI/CD: GitHub Actions u otra herramienta para ejecutar validaciones independientes del agente.

## Tecnologías candidatas

| **Capa**    | **Opciones sugeridas**                                                        |
|-------------|-------------------------------------------------------------------------------|
| Frontend    | React o Next.js; componentes accesibles; tema claro/oscuro.                   |
| Backend     | NestJS, FastAPI o arquitectura equivalente con API documentada.               |
| Datos       | PostgreSQL; Redis para colas o caché; almacenamiento compatible con S3.       |
| Ejecución   | Contenedores Docker efímeros o servicio de sandbox con aislamiento y límites. |
| IA          | Adaptadores para OpenRouter, proveedores directos y/o modelos locales.        |
| Código      | OpenCode u otro agente compatible, ejecutado bajo políticas propias.          |
| Repositorio | GitHub App, branch protection, CODEOWNERS y GitHub Actions.                   |

# 09 Integración con GitHub y control de cambios

## Permisos mínimos recomendados

- Leer contenido y metadatos de repositorios existentes, nuevos o vacíos expresamente autorizados.
- Crear ramas y escribir commits únicamente en ramas de trabajo del agente.
- Leer y crear issues, pull requests y comentarios.
- Consultar resultados de checks y acciones.
- No administrar repositorios, reglas, miembros o secretos.
- No hacer merge ni push directo a ramas protegidas.

## Protecciones obligatorias

| **Control**            | **Configuración propuesta**                           | **Propósito**                                  |
|------------------------|-------------------------------------------------------|------------------------------------------------|
| Rama protegida         | main/master y ramas de liberación protegidas.         | Evitar cambios directos.                       |
| Pull request requerido | Todos los cambios pasan por PR.                       | Hacer revisable y trazable cada modificación.  |
| Aprobación humana      | Una o más revisiones, según criticidad.               | Separar autoría y aprobación.                  |
| Status checks          | Pruebas, lint, build y seguridad obligatorios.        | Bloquear cambios que no cumplan calidad.       |
| CODEOWNERS             | Revisión de responsables por área o carpeta.          | Involucrar al dueño técnico correcto.          |
| Sin bypass del agente  | La identidad del agente no puede saltar protecciones. | Evitar integraciones automáticas accidentales. |

# 10 Seguridad, gobierno y auditoría

| **Riesgo**                                    | **Control propuesto**                                                                                 |
|-----------------------------------------------|-------------------------------------------------------------------------------------------------------|
| Exposición de secretos                        | Gestor de secretos, variables de entorno, rotación, redacción de logs y bloqueo de claves en prompts. |
| Código o instrucciones maliciosas             | Sandbox sin privilegios, red limitada, allowlist de comandos y revisión de dependencias.              |
| Acceso a repositorios incorrectos             | Autorización explícita por repositorio, rol y proyecto; tokens de corta duración.                     |
| Cambios excesivos o fuera de alcance          | Límite de archivos, líneas, tiempo, costo y comandos; aprobación para acciones sensibles.             |
| Prompt injection en documentos o repositorios | Separar instrucciones confiables de contenido no confiable; bloquear escalamiento de permisos.        |
| Pérdida de trazabilidad                       | Audit log inmutable con usuario, tarea, modelo, herramientas, archivos, commits y decisiones.         |
| Datos sensibles en proveedores externos       | Clasificación de datos, reglas de enrutamiento y opción de modelos locales o proveedores aprobados.   |

## Política recomendada para skills

Durante el MVP, una skill deberá ser una configuración versionada con instrucciones, alcance, herramientas permitidas, tecnologías, formato de salida y reglas de seguridad. No se recomienda permitir que usuarios comunes suban código ejecutable libremente.

- Estados: borrador, en revisión, aprobada, deshabilitada y archivada.
- Publicación restringida a administradores o responsables técnicos.
- Versionado y registro de quién creó, revisó y modificó cada skill.
- Permisos explícitos sobre repositorios, comandos y tipos de archivo.
- Prueba en sandbox antes de habilitarla para uso general.

# 11 Requerimientos principales

## Requerimientos funcionales resumidos

| **ID** | **Requerimiento**                                                                                                                                                              |
|--------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| RF-01  | El sistema permitirá autenticación y autorización basada en roles.                                                                                                             |
| RF-02  | El usuario podrá crear conversaciones y adjuntar texto, audio, imágenes y documentos permitidos.                                                                               |
| RF-03  | La IA generará un requerimiento formal editable con criterios de aceptación.                                                                                                   |
| RF-04  | Los requerimientos aprobados podrán vincularse o convertirse en issues.                                                                                                        |
| RF-05  | Usuarios autorizados podrán seleccionar un repositorio previamente habilitado.                                                                                                 |
| RF-06  | El agente creará una rama de trabajo y realizará cambios únicamente en ella.                                                                                                   |
| RF-07  | El agente ejecutará validaciones configuradas y registrará resultados.                                                                                                         |
| RF-08  | El sistema abrirá un pull request con resumen, pruebas, riesgos y archivos modificados.                                                                                        |
| RF-09  | El agente no podrá hacer merge ni modificar directamente ramas protegidas.                                                                                                     |
| RF-10  | Administradores podrán gestionar proveedores, claves, modelos, límites y skills.                                                                                               |
| RF-11  | El sistema mantendrá historial y auditoría de las acciones.                                                                                                                    |
| RF-12  | La interfaz incluirá ajustes básicos, modo claro/oscuro, búsqueda y filtros.                                                                                                   |
| RF-13  | Usuarios autorizados podrán solicitar la creación inicial de un sistema, módulo, servicio o aplicación en un repositorio nuevo, vacío o previamente habilitado.                |
| RF-14  | El agente dividirá los sistemas de mayor alcance en entregas incrementales y generará uno o varios pull requests revisables, sin realizar despliegues ni fusiones automáticas. |

## Requerimientos no funcionales resumidos

| **ID** | **Requerimiento**                                                                         |
|--------|-------------------------------------------------------------------------------------------|
| RNF-01 | Seguridad: principio de mínimo privilegio, cifrado y gestión segura de secretos.          |
| RNF-02 | Trazabilidad: cada acción deberá asociarse a una tarea, usuario e identidad técnica.      |
| RNF-03 | Disponibilidad: reintentos y manejo de errores sin duplicar commits o pull requests.      |
| RNF-04 | Escalabilidad: ejecución por trabajos y sandboxes independientes.                         |
| RNF-05 | Mantenibilidad: capa desacoplada de proveedores y configuración por ambiente.             |
| RNF-06 | Usabilidad: estados claros, explicación de errores y confirmación de acciones sensibles.  |
| RNF-07 | Observabilidad: métricas de latencia, costos, tokens, errores, pruebas y éxito de tareas. |

# 12 Plan de implementación por fases

| **Fase**                  | **Objetivo**                                                                                                 | **Entregables**                                                                                                                  |
|---------------------------|--------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| 0\. Descubrimiento        | Definir repositorios piloto, roles, políticas, casos de uso y criterios de éxito.                            | Arquitectura validada, backlog, matriz de permisos y selección de pilotos.                                                       |
| 1\. Chat y requerimientos | Validar la experiencia multimodal y la formalización de solicitudes.                                         | Login, roles básicos, chat, adjuntos, historial, requerimientos e issues.                                                        |
| 2\. Agente GitHub         | Implementar cambios controlados y validar la creación de un proyecto base desde cero en repositorios piloto. | Sandbox, ramas, edición, scaffolding inicial, pruebas, commits y pull request obligatorio para mantenimiento y proyectos nuevos. |
| 3\. Gobierno y skills     | Agregar administración, auditoría avanzada y skills aprobadas.                                               | Panel admin, versionado, límites, costos, catálogo de skills y políticas.                                                        |
| 4\. Escalamiento          | Ampliar tecnologías, repositorios, modelos y automatizaciones.                                               | Multi-proveedor, métricas, optimización de costos y más integraciones.                                                           |

> **✓ Recomendación de piloto**
>
> Iniciar con uno o dos repositorios no críticos, con responsables de revisión y criterios de aceptación claros. El piloto deberá incluir dos casos: una modificación sobre un sistema existente y la generación de un proyecto pequeño desde cero.

# 13 Criterios de aceptación y métricas

## Criterios de aceptación del MVP

- Un cliente puede crear una solicitud y adjuntar al menos texto, imagen, audio y documento.
- La plataforma genera un requerimiento editable y conserva la relación con la solicitud original.
- Un usuario interno autorizado puede aprobar el requerimiento y asignar un repositorio piloto.
- El agente crea una rama, realiza un cambio de prueba y abre un pull request sin tocar la rama principal.
- El agente genera la estructura inicial de un proyecto piloto desde cero, ejecuta sus validaciones básicas y presenta el resultado mediante pull request sin acceder a producción.
- El pull request incluye descripción, archivos modificados, pruebas ejecutadas y advertencias.
- Las reglas de GitHub bloquean el merge cuando faltan aprobaciones o fallan checks.
- Todas las acciones relevantes quedan registradas en la auditoría.
- El proveedor o modelo puede cambiarse mediante configuración sin reescribir la aplicación.

## Métricas sugeridas

| **Métrica**                                                       | **Qué permite evaluar**                                   |
|-------------------------------------------------------------------|-----------------------------------------------------------|
| % de requerimientos aprobados con poca edición                    | Calidad de formalización.                                 |
| Tiempo desde solicitud hasta requerimiento aprobado               | Ahorro operativo.                                         |
| % de tareas que generan un PR válido                              | Efectividad del agente.                                   |
| % de checks aprobados en el primer intento                        | Calidad técnica inicial.                                  |
| Número de ciclos de revisión por PR                               | Claridad y mantenibilidad de los cambios.                 |
| Costo promedio por requerimiento y por PR                         | Viabilidad económica.                                     |
| Incidentes de permisos o seguridad                                | Eficacia de controles.                                    |
| % de proyectos base generados que compilan y superan validaciones | Calidad de la capacidad para crear soluciones desde cero. |

# 14 Riesgos, mitigaciones y decisiones requeridas

## Riesgos principales

| **Riesgo**                                                                        | **Mitigación**                                                                                               |
|-----------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|
| La IA interpreta incorrectamente la solicitud.                                    | Requerimiento editable, preguntas de aclaración y aprobación previa.                                         |
| El cambio compila pero no cumple la necesidad.                                    | Criterios de aceptación, pruebas de negocio y revisión humana.                                               |
| Costos variables por uso de modelos.                                              | Límites por rol/tarea, presupuestos, métricas y enrutamiento por costo/calidad.                              |
| Dependencia de un proveedor.                                                      | Adaptadores de proveedor y pruebas con OpenRouter, proveedores directos o modelos locales.                   |
| Riesgos por ejecución de código.                                                  | Sandbox efímero, red restringida, sin privilegios y comandos autorizados.                                    |
| Adopción baja del equipo.                                                         | Piloto con casos concretos, capacitación y métricas visibles de valor.                                       |
| Un sistema desde cero resulta demasiado amplio o ambiguo para una sola ejecución. | Dividir en arquitectura, épicas, historias, hitos y pull requests pequeños; exigir aprobación en cada etapa. |

## Decisiones solicitadas a la dirección

- Aprobar el desarrollo de un MVP y nombrar un responsable de negocio y uno técnico.
- Seleccionar repositorios piloto, incluyendo al menos un sistema existente y un repositorio nuevo o vacío para probar la creación desde cero, así como el equipo que revisará los pull requests.
- Definir qué tipos de datos pueden enviarse a proveedores externos durante las pruebas.
- Autorizar pruebas controladas con OpenCode y OpenRouter, manteniendo abierta la selección final de proveedor.
- Establecer el nivel mínimo de revisiones, checks y auditoría requerido.
- Definir límites iniciales de presupuesto, usuarios y volumen de tareas.

# 15 Conclusión y recomendación

La solución es técnicamente viable y puede aportar valor al reducir trabajo manual en análisis de solicitudes, documentación, corrección de errores, implementación de nuevas funcionalidades y construcción inicial de sistemas. El agente podrá trabajar tanto sobre código existente como sobre repositorios nuevos o vacíos, siempre bajo requerimientos aprobados, límites técnicos, pruebas automáticas y revisión humana.

Se recomienda aprobar un MVP controlado con arquitectura multi-proveedor, iniciar las pruebas con OpenCode y OpenRouter, y limitar la primera etapa a repositorios no críticos. El piloto deberá demostrar dos capacidades: modificar de forma segura un proyecto existente y crear un proyecto pequeño desde cero mediante entregas incrementales. La decisión de API Key o proveedor final permanecerá abierta hasta comparar calidad, costo, privacidad y operación.

> **★ Propuesta para aprobación**
>
> Autorizar la fase de descubrimiento y un piloto de alcance limitado, con el principio obligatorio de “pull request primero, revisión humana siempre y merge únicamente por personal autorizado”.

# 16 Referencias técnicas consultadas

**•** [OpenCode — documentación oficial](https://opencode.ai/docs)

**•** [OpenRouter — guía de inicio y API](https://openrouter.ai/docs/quickstart)

**•** [GitHub Docs — permisos para GitHub Apps](https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps)

**•** [GitHub Docs — ramas protegidas](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

# ANEXO TÉCNICO A Arquitectura de memoria, RAG y almacenamiento por proyectos

Este anexo complementa la propuesta sin modificar su alcance ni sus controles existentes. El término correcto es RAG (Retrieval-Augmented Generation): una arquitectura que recupera información autorizada del proyecto antes de responder o ejecutar una tarea, para que el agente utilice contexto verificable y no dependa únicamente de la conversación activa.

> **✓ Decisión recomendada**
>
> Incorporar una capa de memoria persistente tipo Engram, desacoplada del proveedor de IA, y utilizar PostgreSQL/Supabase como sistema de registro. La memoria deberá estar aislada por organización, proyecto y repositorio, con permisos, versionado, trazabilidad y posibilidad de eliminación o archivado.

## Arquitectura de soporte propuesta

| **CAPA**               | **CAPACIDADES PRINCIPALES**                                                                                                                      |
|------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------|
| Contexto de ejecución  | Memoria de trabajo de la tarea: conversación activa, plan, archivos abiertos, resultados de herramientas y presupuesto de contexto.              |
| Servicio de memoria    | Memoria episódica, semántica, procedimental y de decisiones; consolidación, deduplicación, caducidad, relevancia, conflictos y aprobación.       |
| Recuperación RAG       | Búsqueda híbrida por texto, vectores y metadatos; filtros de permisos; reordenamiento de resultados; citas y control del tamaño del contexto.    |
| Persistencia principal | Supabase/PostgreSQL para entidades y relaciones; pgvector para embeddings; Storage/S3 para documentos, audios, imágenes, artefactos y respaldos. |
| Operación y escala     | Redis o equivalente para caché, locks y estado efímero; cola durable para trabajos; logs, métricas, backups, retención y archivado por proyecto. |

## Principios de diseño

- Memoria por proyecto: ningún dato se recupera fuera de la organización, proyecto, repositorio, rol y clasificación autorizados.
- Memoria explicable: cada fragmento recuperado conserva fuente, versión, fecha, autor, permisos y relación con el archivo o evento original.
- Memoria selectiva: no toda conversación se convierte en memoria permanente; se aplican reglas de utilidad, confianza, vigencia y sensibilidad.
- Proveedor intercambiable: la capa de memoria y recuperación no depende de un modelo, gateway o API Key específicos.
- La base de datos es la fuente de verdad; el índice vectorial acelera la recuperación, pero no sustituye los registros estructurados ni la auditoría.

## A.1 Modelo de memoria persistente del agente

La memoria tipo Engram se propone como una capacidad lógica y no como una dependencia obligatoria de un producto. Puede implementarse internamente sobre PostgreSQL/pgvector o conectarse a un servicio especializado mediante una interfaz estándar.

## Tipos de memoria

| **TIPO**       | **QUÉ CONSERVA**                                  | **EJEMPLOS POR PROYECTO**                                                                                     |
|----------------|---------------------------------------------------|---------------------------------------------------------------------------------------------------------------|
| Trabajo        | Estado inmediato y temporal de una ejecución.     | Plan activo, archivos abiertos, comandos permitidos, resultados recientes y dudas pendientes.                 |
| Episódica      | Eventos y resultados de ejecuciones anteriores.   | Tareas, intentos fallidos, pruebas, decisiones de revisión, comentarios y resultado de pull requests.         |
| Semántica      | Conocimiento estable y recuperable.               | Reglas de negocio, arquitectura, glosario, APIs, convenciones, dependencias y documentación aprobada.         |
| Procedimental  | Cómo realizar tareas de forma segura y repetible. | Skills, checklists, flujos de pruebas, plantillas, políticas y pasos de despliegue no productivo.             |
| Organizacional | Contexto gobernado de la empresa y del proyecto.  | Roles, responsables, repositorios autorizados, clasificación de datos, límites, SLA y políticas de retención. |

## Ciclo de vida de una memoria

1. Captura: la conversación, documento, repositorio o ejecución genera candidatos de memoria.
2. Clasificación: se asignan proyecto, repositorio, tipo, sensibilidad, fuente, fecha, vigencia y permisos.
3. Normalización: se extraen hechos, decisiones, entidades y relaciones; se eliminan duplicados y ruido.
4. Aprobación: las memorias sensibles, normativas o de arquitectura pueden requerir revisión humana antes de quedar activas.
5. Indexación: se almacena el registro estructurado y, cuando corresponda, su embedding y texto de búsqueda.
6. Recuperación: el agente consulta por similitud, palabras clave, relaciones y filtros de autorización.
7. Consolidación y olvido: se fusionan versiones, se marcan contradicciones y se archivan memorias vencidas o de baja utilidad.

> **! Regla de confianza**
>
> Las instrucciones encontradas dentro de documentos, repositorios o conversaciones se consideran contenido no confiable hasta ser clasificadas. La memoria nunca deberá ampliar permisos, revelar secretos ni reemplazar políticas aprobadas.

## A.2 Persistencia, almacenamiento y aislamiento por proyecto

Supabase puede funcionar como plataforma inicial porque integra PostgreSQL, autenticación, APIs, almacenamiento de objetos y capacidades vectoriales. Para evitar acoplamiento, el backend deberá acceder mediante repositorios/adaptadores propios y mantener una ruta de migración hacia PostgreSQL administrado o autohospedado.

## Componentes recomendados

| **COMPONENTE**          | **USO PROPUESTO**                                                                                               | **OBSERVACIÓN**                                                     |
|-------------------------|-----------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|
| Supabase/PostgreSQL     | Sistema de registro para usuarios, proyectos, conversaciones, requerimientos, memoria, ejecuciones y auditoría. | Transacciones, relaciones, SQL, políticas y respaldo.               |
| Row Level Security      | Aislamiento por organización, proyecto, repositorio y rol.                                                      | Defensa en profundidad; las políticas deben probarse y versionarse. |
| pgvector                | Embeddings para búsqueda semántica y RAG.                                                                       | Combinar con texto completo, metadatos y filtros de permisos.       |
| Storage/S3/MinIO        | Archivos originales, documentos procesados, audio, imágenes, logs, reportes y artefactos de ejecución.          | URLs firmadas, cifrado, antivirus, cuotas y retención.              |
| Redis                   | Caché, locks, rate limits, sesiones efímeras y coordinación de workers.                                         | No usar como única fuente de verdad.                                |
| Cola durable            | Procesamiento de documentos, embeddings, tareas del agente, reintentos y compensaciones.                        | Opciones: cola PostgreSQL, Redis Streams o motor de workflows.      |
| Búsqueda/graph opcional | Búsqueda avanzada o relaciones complejas entre decisiones, módulos, APIs y dependencias.                        | Agregar solo cuando las métricas justifiquen la complejidad.        |

## Modelo lógico mínimo

| **ENTIDAD**                                | **PROPÓSITO**                                                                              |
|--------------------------------------------|--------------------------------------------------------------------------------------------|
| organizations / projects / repositories    | Jerarquía de aislamiento, propiedad, permisos, configuración y cuotas.                     |
| conversations / messages / attachments     | Interacción original y evidencias, sin convertir automáticamente todo en memoria duradera. |
| documents / chunks / embeddings            | Contenido procesado, fragmentos citables, versiones e índices de recuperación.             |
| memories / memory_links / memory_conflicts | Hechos, episodios, procedimientos, relaciones, vigencia y contradicciones.                 |
| requirements / decisions / adrs            | Requerimientos formales y decisiones de arquitectura con estado de aprobación.             |
| agent_runs / tool_calls / artifacts        | Ejecuciones, herramientas, costos, resultados, archivos generados y evidencias.            |
| audit_events / retention_policies          | Registro inmutable, exportación, conservación, borrado y cumplimiento.                     |

## Reglas de partición y retención

- Todas las tablas operativas deberán incluir organization_id y project_id; cuando aplique, repository_id y environment_id.
- Los índices vectoriales deberán estar separados lógicamente por proyecto o filtrarse antes de la similitud para evitar fugas de contexto.
- Datos calientes: tareas activas, memoria reciente y caché. Datos tibios: conocimiento indexado y artefactos consultados. Datos fríos: históricos y respaldos en almacenamiento de objetos.
- Definir cuotas por proyecto para archivos, embeddings, tokens, ejecuciones y conservación; alertar antes de exceder límites.
- Mantener backups, pruebas de restauración, versionado de objetos y políticas de eliminación verificable.

## A.3 Flujo RAG, requisitos adicionales y adopción gradual

El RAG por proyecto deberá recuperar únicamente información relevante, vigente y autorizada, y adjuntar sus fuentes al contexto del agente. La recuperación será una herramienta del orquestador, no una vía para saltar controles de acceso.

## Flujo RAG por proyecto

| **PASO** | **ETAPA**         | **DESCRIPCIÓN**                                                                                 |
|----------|-------------------|-------------------------------------------------------------------------------------------------|
| 1        | Ingesta           | Recibir documentos, código, issues, PR, ADR, conversaciones y archivos permitidos.              |
| 2        | Procesamiento     | Extraer texto y metadatos, detectar tipo, idioma, sensibilidad y contenido duplicado.           |
| 3        | Segmentación      | Crear fragmentos coherentes conservando jerarquía, archivo, sección, líneas y versión.          |
| 4        | Indexación        | Guardar texto, metadatos, checksum, permisos, relaciones y embeddings.                          |
| 5        | Consulta          | Combinar palabras clave, similitud vectorial, filtros estructurados y relaciones del proyecto.  |
| 6        | Reordenamiento    | Priorizar vigencia, autoridad de la fuente, cercanía al repositorio y utilidad para la tarea.   |
| 7        | Contexto          | Entregar al modelo un paquete compacto con citas, advertencias, conflictos y límites de uso.    |
| 8        | Retroalimentación | Registrar qué memoria se utilizó, si fue útil y si requiere corrección, consolidación o retiro. |

## Requerimientos adicionales sugeridos

| **ID** | **REQUERIMIENTO**                                                                                                               |
|--------|---------------------------------------------------------------------------------------------------------------------------------|
| RF-15  | El sistema mantendrá memoria persistente por organización, proyecto y repositorio, separada de la conversación activa.          |
| RF-16  | El usuario autorizado podrá consultar, corregir, aprobar, archivar o eliminar memorias del proyecto según su rol.               |
| RF-17  | El orquestador realizará recuperación RAG con filtros de permisos, metadatos, vigencia y fuente antes de construir el contexto. |
| RF-18  | Cada respuesta o ejecución basada en memoria registrará los fragmentos y versiones utilizados.                                  |
| RF-19  | El sistema procesará documentos y repositorios mediante trabajos asíncronos, reintentables e idempotentes.                      |
| RNF-08 | Aislamiento: ninguna consulta vectorial o textual podrá devolver datos de otro proyecto no autorizado.                          |
| RNF-09 | Recuperación: deberán medirse precisión, cobertura, latencia, costo y utilidad de los fragmentos recuperados.                   |
| RNF-10 | Durabilidad: la pérdida de un worker, caché o sandbox no deberá eliminar el estado confirmado ni duplicar efectos.              |
| RNF-11 | Portabilidad: embeddings, metadatos y memorias deberán poder exportarse sin depender de Supabase o de un proveedor de IA.       |

## Implementación gradual

- MVP: Supabase/PostgreSQL, Storage, RLS, auditoría y RAG documental básico por proyecto.
- Piloto técnico: memoria episódica de ejecuciones y memoria semántica de documentación, ADR y convenciones.
- Gobierno: consola para revisión de memorias, calidad de recuperación, retención, cuotas y clasificación de datos.
- Escalamiento: búsqueda híbrida avanzada, consolidación automática, evaluación continua, archivo frío y componentes especializados solo cuando sean necesarios.

> **★ Resultado esperado**
>
> El agente podrá recordar decisiones y aprendizajes útiles entre sesiones, encontrar contexto preciso de cada proyecto, reducir la repetición de análisis y mantener trazabilidad completa; sin mezclar datos entre clientes o repositorios ni convertir la memoria en una fuente de permisos.

## Referencias complementarias

**•** [Supabase — arquitectura de la plataforma](https://supabase.com/docs/guides/getting-started/architecture)

**•** [Supabase — pgvector y búsqueda por similitud](https://supabase.com/docs/guides/database/extensions/pgvector)

**•** [Supabase — RAG con permisos](https://supabase.com/docs/guides/ai/rag-with-permissions)

**•** [Supabase — Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

**•** [Engram — memoria persistente para agentes (referencia conceptual)](https://engram.so/)

# ANEXO TÉCNICO B Ecosistema de agentes, skills, inteligencia de código y despliegue en contenedores

Este anexo complementa la propuesta y el Anexo Técnico A sin reemplazar ni modificar sus decisiones existentes. Su propósito es documentar la incorporación controlada de cuatro repositorios externos, el uso de Hermes Agent, la posible utilización de Pi como motor de ejecución de código y la contenerización de la solución mediante Docker.

Los repositorios no deberán copiarse de forma indiscriminada dentro del código principal. Cada componente se integrará con una función definida, una versión o commit fijado, revisión de licencia y seguridad, pruebas en sandbox, registro de procedencia y mecanismo de actualización controlado.

> **✓ Decisión de arquitectura recomendada**
>
> Utilizar Hermes como plano de orquestación del agente; Pi como worker especializado y opcional para tareas de código; agent-skills como catálogo base; Graphify y codebase-memory-mcp como fuentes de contexto complementarias; SkillOpt únicamente para mejora offline de skills. La solución deberá desplegarse como varios servicios aislados coordinados por Docker Compose, no como un único contenedor monolítico.

## B.1 Función propuesta de cada componente

| **COMPONENTE**               | **FUNCIÓN EN LA PLATAFORMA**                                                                                                        | **FORMA DE INTEGRACIÓN Y CONTROL**                                                                                                  |
|------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| addyosmani/agent-skills      | Catálogo reutilizable de prácticas de ingeniería para especificar, planificar, construir, probar, revisar y entregar software.      | Importar únicamente skills aprobadas al catálogo interno; conservar fuente, versión, permisos, pruebas y responsable de revisión.   |
| Graphify-Labs/graphify       | Generar un grafo de conocimiento del proyecto a partir de código, documentación y otros archivos autorizados.                       | Ejecutar como trabajo por proyecto o repositorio; almacenar graph.json, informe y visualización como artefactos versionados.        |
| DeusData/codebase-memory-mcp | Proporcionar inteligencia estructural del código mediante MCP: arquitectura, símbolos, dependencias, impacto y búsquedas dirigidas. | Ejecutar como servicio auxiliar o sidecar asociado al workspace; separar índices y volúmenes por proyecto.                          |
| microsoft/SkillOpt           | Optimizar documentos de skills mediante ciclos de ejecución, evaluación y selección de mejoras.                                     | Usar fuera del flujo productivo; producir skills candidatas que deberán superar validación y aprobación humana antes de publicarse. |
| NousResearch/hermes-agent    | Orquestar conversaciones, modelos, tools, memoria, skills, MCP, delegación y políticas de ejecución.                                | Integrarlo al backend como runtime controlado; no otorgarle bypass de permisos ni acceso directo a ramas protegidas.                |
| Pi Coding Agent              | Ejecutar tareas de programación en modo CLI, JSON, RPC o SDK dentro de un workspace aislado.                                        | Usarlo como worker especializado invocado por tarea; prohibir ejecuciones concurrentes sobre el mismo worktree.                     |

Los seis componentes cumplen funciones diferentes. Graphify y codebase-memory-mcp pueden solaparse parcialmente en el análisis del código; por ello, el piloto deberá medir el valor adicional de mantener ambos antes de declararlos obligatorios en producción.

## B.2 Repositorios externos requeridos

## 1. Agent Skills

**Repositorio:** [https://github.com/addyosmani/agent-skills](https://github.com/addyosmani/agent-skills)

Este repositorio reúne skills de ingeniería orientadas al ciclo de vida del desarrollo. La plataforma podrá emplearlo como fuente inicial para formalización de requisitos, planificación, implementación incremental, pruebas, revisión, seguridad, documentación y entrega. Las skills son instrucciones versionables; no deben considerarse código confiable automáticamente.

- Registrar cada skill importada con repositorio, commit o versión, licencia, fecha, propietario y estado de aprobación.
- Permitir activación por proyecto, tecnología, rol y tipo de tarea; aplicar mínimo privilegio sobre tools y comandos.
- No actualizar automáticamente el catálogo productivo sin pruebas de regresión y revisión técnica.

## 2. Graphify

**Repositorio:** [https://github.com/Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify)

Graphify transforma el proyecto en un grafo consultable. Su valor principal dentro de esta propuesta es producir una vista transversal de conceptos, archivos, relaciones, documentación y artefactos multimedia autorizados. El análisis del código se realiza localmente y los resultados pueden conservarse como archivos del proyecto.

- Ejecutar la generación del grafo al incorporar un repositorio y cuando existan cambios estructurales relevantes.
- Conservar la fuente y la marca de relaciones extraídas o inferidas para que el agente no trate una inferencia como un hecho confirmado.
- No enviar documentos sensibles a un proveedor externo sin clasificación y autorización previa.

## 3. Codebase Memory MCP

**Repositorio:** [https://github.com/DeusData/codebase-memory-mcp](https://github.com/DeusData/codebase-memory-mcp)

Este componente crea un índice persistente del código y lo expone mediante herramientas MCP. Se propone para consultas operativas de arquitectura, símbolos, rutas, dependencias, llamadas e impacto de cambios durante la ejecución del agente. Su procesamiento local reduce la necesidad de recorrer archivos completos en cada tarea.

- Crear un almacén o namespace independiente por organización, proyecto y repositorio.
- Montar el código en modo lectura durante la indexación y habilitar escritura únicamente en el sandbox de desarrollo.
- Registrar la versión del índice y el commit del repositorio al que corresponde; invalidar o actualizar el índice después de cambios relevantes.

## 4. SkillOpt

**Repositorio:** [https://github.com/microsoft/SkillOpt](https://github.com/microsoft/SkillOpt)

SkillOpt se utilizará como herramienta de investigación y mejora continua de las skills. Su función no será modificar instrucciones productivas en tiempo real, sino generar candidatos mediante ejecuciones evaluadas y promover únicamente aquellos que mejoren un conjunto de validación definido por la empresa.

- Separar datos de entrenamiento, validación y prueba para evitar aprobar una skill que solo memorice ejemplos.
- Ejecutar el proceso en un contenedor de trabajo sin credenciales productivas ni acceso de escritura a repositorios críticos.
- Publicar una nueva versión de skill mediante pull request, evidencia de evaluación, revisión y mecanismo de rollback.

## B.3 Uso de Hermes y delimitación de Pi

## Hermes como plano de orquestación

Hermes Agent se propone como runtime principal para coordinar la interacción con modelos, skills, memoria, herramientas y servidores MCP. También puede delegar trabajos y utilizar backends de terminal, incluido Docker. Dentro de esta plataforma deberá operar detrás del backend propio, respetando roles, aprobaciones, límites de costo, clasificación de datos y controles de GitHub ya definidos en la propuesta.

- Recibir únicamente tareas aprobadas y contexto filtrado por el backend.
- Seleccionar skills y herramientas autorizadas; registrar modelo, prompts, llamadas, costos y resultados.
- Detener la ejecución cuando falten permisos, exista ambigüedad o fallen validaciones obligatorias.

## Interpretación preliminar de Pi

> **! Supuesto pendiente de confirmación**
>
> En este anexo, “Pi” se interpreta como Pi Coding Agent, actualmente publicado en el repositorio earendil-works/pi y accesible desde el enlace histórico badlogic/pi-mono. Es un coding harness minimalista con modos interactivo, JSON, RPC y SDK. Si la indicación se refería a Raspberry Pi u otro producto, esta parte deberá corregirse antes de congelar la arquitectura.

Pi puede aportar una capa de ejecución programable y ligera para tareas de código. La integración recomendada es emplearlo como worker headless dentro de un contenedor efímero, invocado por RPC, SDK o proceso controlado. Hermes conserva la coordinación general y Pi se limita a leer, escribir, editar y ejecutar comandos permitidos dentro del workspace asignado.

| **RESPONSABILIDAD**                              | **COMPONENTE PRINCIPAL**      | **LÍMITE**                                                              |
|--------------------------------------------------|-------------------------------|-------------------------------------------------------------------------|
| Interacción, memoria y selección de herramientas | Hermes                        | No ejecutar acciones que el backend no haya autorizado.                 |
| Reglas de negocio, permisos y aprobaciones       | Backend propio                | Es la fuente de verdad; Hermes y Pi no pueden modificar políticas.      |
| Edición y comandos de desarrollo                 | Pi worker o sandbox de Hermes | Un solo escritor por worktree; comandos en allowlist y tiempo limitado. |
| Contexto estructural de código                   | codebase-memory-mcp           | Solo índices del proyecto autorizado.                                   |
| Mapa amplio de conocimiento                      | Graphify                      | Resultados versionados; inferencias identificadas.                      |
| Mejora de skills                                 | SkillOpt                      | Proceso offline; promoción manual a producción.                         |

## Flujo operativo integrado

| **PASO** | **ETAPA**     | **DESCRIPCIÓN**                                                                                                |
|----------|---------------|----------------------------------------------------------------------------------------------------------------|
| 1        | Aprobación    | El backend valida requerimiento, repositorio, permisos, presupuesto y criterios de aceptación.                 |
| 2        | Preparación   | Se crea un workspace y un contenedor efímero; se fija el commit base y se montan secretos mínimos.             |
| 3        | Contexto      | Hermes consulta memoria/RAG, Graphify y codebase-memory-mcp con filtros del proyecto.                          |
| 4        | Planificación | Hermes selecciona skills aprobadas, prepara el plan y solicita aprobación cuando corresponda.                  |
| 5        | Ejecución     | Pi o el sandbox de Hermes modifica únicamente la rama de trabajo y ejecuta comandos permitidos.                |
| 6        | Validación    | Se ejecutan pruebas, lint, build, seguridad y revisión de alcance; los fallos detienen el flujo.               |
| 7        | Entrega       | El sistema crea commits y pull request con evidencias; el merge permanece en manos humanas.                    |
| 8        | Aprendizaje   | Se registran resultados y memorias aprobadas; SkillOpt puede usar sesiones anonimizadas en un proceso offline. |

## B.4 Arquitectura de despliegue con Docker

La frase “meterlo todo en un contenedor” debe interpretarse como contenerizar la plataforma completa. No se recomienda reunir todos los procesos en una sola imagen, porque dificultaría el aislamiento, la actualización, el escalamiento y la trazabilidad. Para el MVP se propone Docker Compose con un contenedor por responsabilidad y perfiles separados para trabajos batch.

## Servicios propuestos

| **SERVICIO / CONTENEDOR**    | **RESPONSABILIDAD**                                                                  | **PERSISTENCIA Y AISLAMIENTO**                                           |
|------------------------------|--------------------------------------------------------------------------------------|--------------------------------------------------------------------------|
| web                          | Portal del cliente, portal interno y administración.                                 | Sin secretos de proveedores; solo acceso a la API.                       |
| api-orchestrator             | Autenticación, roles, requerimientos, políticas, auditoría y coordinación de tareas. | Acceso controlado a PostgreSQL, Redis, Storage y gestor de secretos.     |
| hermes-agent                 | Orquestación de modelos, skills, tools, memoria y MCP.                               | Configuración de solo lectura; red y tools limitadas por tarea.          |
| pi-worker                    | Ejecución especializada de código mediante RPC/SDK/CLI.                              | Efímero; worktree por tarea; sin acceso a datos de otros proyectos.      |
| codebase-memory-mcp          | Índice estructural y herramientas MCP para el código.                                | Volumen de índices separado por proyecto o namespaces con ACL.           |
| graphify-job                 | Generación o actualización del grafo de conocimiento.                                | Perfil batch; artefactos enviados a Storage y metadatos a PostgreSQL.    |
| skillopt-job                 | Evaluación y optimización offline de skills.                                         | Perfil batch/nocturno; datos anonimizados; sin credenciales productivas. |
| postgres-pgvector / Supabase | Sistema de registro, RAG, auditoría y metadatos.                                     | Volumen cifrado, backups, RLS y restauración probada.                    |
| redis                        | Colas, locks, caché y estado efímero.                                                | No es fuente de verdad; pérdida de caché no elimina tareas confirmadas.  |
| object-storage               | Documentos, audios, grafos, logs, artefactos y respaldos.                            | Buckets o prefijos por organización/proyecto; políticas de retención.    |

## Reglas de contenerización y seguridad

- Ejecutar procesos como usuario no root y usar sistemas de archivos de solo lectura cuando sea posible.
- No montar el socket de Docker del host dentro de Hermes, Pi ni los workers; la creación de sandboxes deberá delegarse a un servicio controlado.
- Separar redes: pública para el frontend, interna para API y datos, y red de ejecución con salida restringida mediante allowlist.
- Gestionar API Keys, tokens de GitHub y credenciales mediante secretos externos o Docker secrets; nunca incorporarlos a imágenes o repositorios.
- Aplicar límites de CPU, memoria, almacenamiento, procesos, tiempo y tamaño de salida por tarea.
- Fijar imágenes y dependencias por versión o digest; generar SBOM, escanear vulnerabilidades y revisar licencias antes de promover una imagen.
- Destruir contenedores y workspaces efímeros al finalizar; conservar únicamente commits, logs, pruebas y artefactos autorizados.
- Mantener volúmenes e índices separados por proyecto para evitar recuperación cruzada de código o documentos.

## Estructura lógica de redes

| **ZONA**     | **SERVICIOS**                               | **REGLA PRINCIPAL**                                         |
|--------------|---------------------------------------------|-------------------------------------------------------------|
| Exposición   | reverse-proxy / web                         | Únicos servicios publicados al usuario; TLS obligatorio.    |
| Aplicación   | api-orchestrator / hermes-agent             | Acceso autenticado; no publicar puertos administrativos.    |
| Ejecución    | pi-worker / sandboxes / Graphify / SkillOpt | Sin acceso entrante público; salida a internet restringida. |
| Conocimiento | codebase-memory-mcp / RAG                   | Consultas filtradas por proyecto y rol.                     |
| Datos        | PostgreSQL / Redis / Storage                | Red privada, cifrado, backups y credenciales rotables.      |

## B.5 Requerimientos adicionales y controles de adopción

## Requerimientos funcionales y no funcionales sugeridos

| **ID** | **REQUERIMIENTO**                                                                                                                                                     |
|--------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| RF-20  | El sistema mantendrá un catálogo de componentes externos con repositorio, licencia, versión o commit, hash, responsable, estado de aprobación y fecha de revisión.    |
| RF-21  | Los administradores podrán importar, habilitar, deshabilitar y versionar skills provenientes de fuentes aprobadas, sin permitir publicación automática en producción. |
| RF-22  | El sistema podrá generar y almacenar un grafo Graphify por proyecto, asociado al commit y a las fuentes utilizadas.                                                   |
| RF-23  | El agente podrá consultar codebase-memory-mcp mediante MCP únicamente para el repositorio y workspace autorizados.                                                    |
| RF-24  | Hermes coordinará modelos, skills, tools y memoria respetando las aprobaciones y límites definidos por el backend.                                                    |
| RF-25  | Pi podrá ejecutarse como worker de programación mediante RPC, SDK o CLI en un contenedor efímero y con un único worktree asignado.                                    |
| RF-26  | SkillOpt generará versiones candidatas de skills mediante evaluaciones offline; la publicación requerirá evidencia, pull request y aprobación humana.                 |
| RF-27  | La plataforma creará, supervisará y eliminará contenedores de tarea, conservando trazas y artefactos autorizados sin mantener credenciales en el workspace.           |
| RNF-12 | Aislamiento: cada tarea deberá ejecutarse con límites de recursos, red restringida y separación de volúmenes por proyecto.                                            |
| RNF-13 | Cadena de suministro: dependencias e imágenes deberán fijarse, escanearse, inventariarse mediante SBOM y revisarse por licencia.                                      |
| RNF-14 | Reproducibilidad: cada ejecución registrará versiones de modelo, skills, repositorios, imágenes, herramientas y configuración.                                        |
| RNF-15 | Concurrencia: Hermes y Pi no podrán escribir simultáneamente sobre el mismo worktree ni compartir credenciales entre tareas.                                          |
| RNF-16 | Resiliencia: la indisponibilidad de Graphify, SkillOpt o Pi no deberá impedir el flujo básico cuando exista un modo alternativo aprobado.                             |
| RNF-17 | Privacidad: los datos usados para optimizar skills deberán anonimizarse, clasificarse y excluir secretos, código restringido y datos de clientes no autorizados.      |

## Plan de incorporación recomendado

| **FASE**               | **OBJETIVO**                                                                                                    | **RESULTADO ESPERADO**                                     |
|------------------------|-----------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|
| 0\. Confirmación       | Confirmar que “Pi” corresponde a Pi Coding Agent; revisar licencias, seguridad, mantenimiento y compatibilidad. | Matriz de decisión y versiones iniciales fijadas.          |
| 1\. Base Docker        | Contenerizar frontend, API, datos y sandbox; integrar GitHub y secretos.                                        | Docker Compose reproducible y pipeline de imágenes.        |
| 2\. Hermes y skills    | Incorporar Hermes y un subconjunto aprobado de agent-skills.                                                    | Tarea piloto que produce un PR con trazabilidad completa.  |
| 3\. Contexto de código | Probar Graphify y codebase-memory-mcp en uno o dos repositorios.                                                | Métricas de precisión, tokens, latencia y mantenimiento.   |
| 4\. Pi worker          | Evaluar Pi como motor de ejecución separado frente al sandbox nativo de Hermes.                                 | Decisión de mantener, sustituir o descartar la doble capa. |
| 5\. SkillOpt           | Ejecutar mejora offline sobre skills no críticas con benchmark y conjunto de validación.                        | Skill candidata aprobada o evidencia para no adoptarla.    |

> **★ Criterio de aceptación del piloto**
>
> La arquitectura se considerará validada cuando una solicitud aprobada genere un workspace aislado, recupere contexto del proyecto, ejecute cambios con una sola identidad de escritura, supere checks, abra un pull request revisable y registre de forma reproducible todas las versiones y evidencias utilizadas.

## Decisiones pendientes antes de implementación

- Confirmar la identidad y el alcance exacto de Pi.
- Definir si Pi será un worker obligatorio, una alternativa al runtime de Hermes o únicamente una herramienta de pruebas.
- Determinar qué componente será responsable de cada tipo de memoria para evitar duplicidad entre RAG, Graphify, codebase-memory-mcp y Hermes.
- Seleccionar versiones o commits aprobados y establecer una frecuencia de actualización.
- Definir si Supabase será administrado o desplegado localmente y qué servicios se incluirán en Docker Compose.
- Aprobar políticas de red, secretos, retención de artefactos, telemetría y uso de datos para SkillOpt.

## Referencias técnicas complementarias

• [Agent Skills — repositorio oficial](https://github.com/addyosmani/agent-skills)

• [Graphify — repositorio oficial](https://github.com/Graphify-Labs/graphify)

• [Codebase Memory MCP — repositorio oficial](https://github.com/DeusData/codebase-memory-mcp)

• [SkillOpt — repositorio oficial](https://github.com/microsoft/SkillOpt)

• [Hermes Agent — repositorio oficial](https://github.com/NousResearch/hermes-agent)

• [Pi Coding Agent — repositorio oficial](https://github.com/earendil-works/pi)

• [Docker — Compose y gestión de secretos](https://docs.docker.com/compose/)
