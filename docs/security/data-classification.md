# Clasificación de Datos — InverAI

| Nivel | Definición | GDPR Category | Ejemplos |
|-------|-----------|----------|
| **Público** | Información sin riesgo de exposición | Non-personal | Organization name, project name, user name |
| **Interno** | Información operativa no sensible | Non-personal | Conversation titles, task descriptions, skill names |
| **Confidencial** | Información sensible de clientes | Personal Data (Art. 4) | Messages, requirements, memories, documents, audit events, budget amounts |
| **Restringido** | Información crítica o sujeta a regulación | Special Categories (Art. 9) | Password hashes, API keys, provider credentials, encrypted settings, encryption keys |

## Controles por Nivel

| Nivel | Cifrado en Tránsito | Cifrado en Reposo | RLS | Auditoría |
|-------|---------------------|-------------------|-----|-----------|
| Público | TLS | No | No | No |
| Interno | TLS | No | Sí | Sí |
| Confidencial | TLS | Sí (cifrado a nivel columna para campos marcados) | Sí | Sí |
| Restringido | TLS | Sí (cifrado a nivel columna + campo) | Sí | Sí + alertas |
