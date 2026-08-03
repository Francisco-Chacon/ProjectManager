# Runbook: Indisponibilidad de Supabase

**Severidad:** Critical
**Propietario:** Platform Engineering / SRE
**Tiempo de respuesta:** 15 minutos (detección), 30 minutos (mitigación inicial)

## Contexto
Supabase provee autenticación, base de datos (PostgreSQL), almacenamiento (S3) y RLS. Si Supabase cae, la plataforma completa deja de funcionar.

## Síntomas
- Error de conexión a PostgreSQL: `ECONNREFUSED`, timeout
- Error de autenticación: Supabase Auth no responde
- Storage inaccesible: uploads/downloads fallan
- Dashboard de Supabase muestra outage

## Procedimiento

### 1. Verificar alcance del outage
```bash
# ¿Es solo DB, solo Auth, o todo?
curl -s https://status.supabase.com/api/v2/status.json | jq '.status'

# Verificar conectividad desde el backend
docker exec inverai-api-orchestrator node -e "
const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL });
p.query('SELECT 1').then(() => console.log('DB OK')).catch(e => console.error('DB DOWN:', e.message));
"
```

### 2. Degradación — solo DB caída (Auth funciona)
```bash
# Activar modo degraded: solo lectura de datos cacheados
curl -X POST http://localhost:4000/admin/system/degraded-mode \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -d '{"reason": "supabase_db_outage", "mode": "readonly"}'
```

### 3. Degradación — Auth caída (DB funciona)
- Los usuarios autenticados con JWT válido (>1h de expiración) pueden seguir operando.
- Nuevos logins NO funcionan.
- Notificar a usuarios: "Sistema en mantenimiento, autenticación temporalmente no disponible."

### 4. Fallback — PostgreSQL local (si Supabase está caído por horas)
```bash
# Si docker-compose tiene un postgres local (inverai-postgres):
# 1. Verificar que postgres local está corriendo
docker exec inverai-postgres pg_isready -U inverai

# 2. Apuntar DATABASE_URL al postgres local
#    (requiere que los datos estén replicados o que sea un backup reciente)
export DATABASE_URL=postgresql://inverai:inverai_dev@postgres:5432/inverai

# 3. Reiniciar api-orchestrator con la nueva conexión
docker restart inverai-api-orchestrator
```

### 5. Verificar restauración
```bash
# Monitorear hasta que Supabase esté de vuelta
watch -n 30 'curl -s http://localhost:4000/health | jq'

# Cuando Supabase vuelve, restaurar DATABASE_URL original y reiniciar
```

## Escalamiento
- Si el outage dura >1 hora: escalar a Dirección + SRE.
- Activar plan de continuidad: trabajo offline (acumular tareas en cola BullMQ, ejecutar cuando DB vuelva).
- Notificar a todos los usuarios administradores por email/canal de emergencia.
