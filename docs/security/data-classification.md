# Clasificación de Datos — InverAI

| Nivel | Definición | Ejemplos |
|-------|-----------|----------|
| **Público** | Información sin riesgo de exposición | Organization name, project name, user name |
| **Interno** | Información operativa no sensible | Conversation titles, task descriptions, skill names |
| **Confidencial** | Información sensible de clientes | Messages, requirements, memories, documents, audit events, budget amounts |
| **Restringido** | Información crítica o sujeta a regulación | Password hashes, API keys, provider credentials, encrypted settings, encryption keys |

## Controles por Nivel

| Nivel | Cifrado en Tránsito | Cifrado en Reposo | RLS | Auditoría |
|-------|---------------------|-------------------|-----|-----------|
| Público | TLS | No | No | No |
| Interno | TLS | No | Sí | Sí |
| Confidencial | TLS | Sí (cifrado a nivel columna para campos marcados) | Sí | Sí |
| Restringido | TLS | Sí (cifrado a nivel columna + campo) | Sí | Sí + alertas |
