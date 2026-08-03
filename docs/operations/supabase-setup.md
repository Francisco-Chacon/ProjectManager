# Supabase Auth Setup

> **Nota**: Esta guía es para staging/producción con Supabase administrado.
> En desarrollo local se usa PostgreSQL directo vía Docker Compose (`docker compose up -d`).
> Ver [QUICKSTART.md](../QUICKSTART.md) para desarrollo local.

## 1. Crear proyecto en Supabase

Ve a [https://supabase.com](https://supabase.com) → **New Project** → elegir región cercana → crear.

Espera a que la base de datos esté lista (puede tomar 1-2 minutos).

## 2. Obtener credenciales

En el dashboard del proyecto, ir a **Settings** → **API** y copiar:

| Variable | Valor |
|---|---|
| Project URL | `https://<id>.supabase.co` |
| anon/public key | `eyJhbGciOi...` (role `anon`) |
| service_role key | `eyJhbGciOi...` (role `service_role`) |

**IMPORTANTE**: La `service_role` key **SOLO** debe usarse en el backend. Nunca en el frontend, .env público, o código cliente.

## 3. Configurar .env

En `apps/api-orchestrator/`, abrir `.env` (o crearlo desde `.env.example`) y configurar:

```bash
SUPABASE_URL=https://<tu-proyecto>.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## 4. Activar auth real en el código

El archivo `apps/api-orchestrator/src/modules/auth/auth.service.ts` ya contiene la lógica condicional.

La constante `USE_SUPABASE` se activa automáticamente cuando `SUPABASE_URL` y `SUPABASE_ANON_KEY` están definidas en `.env`. No se necesita ningún cambio manual de código.

- Con `.env` configurado → se usa Supabase Auth real
- Sin `.env` configurado → se usa el mock de desarrollo

## 5. Crear tabla `users` en Supabase

Abrir **SQL Editor** en el dashboard de Supabase y ejecutar:

```sql
CREATE TABLE IF NOT EXISTS "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" text UNIQUE NOT NULL,
  "name" text,
  "roles" jsonb DEFAULT '["desarrollador"]'::jsonb,
  "organization_id" uuid,
  "avatar_url" text,
  "settings" jsonb DEFAULT '{}'::jsonb,
  "created_at" timestamptz DEFAULT now(),
  "updated_at" timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "organizations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "slug" text UNIQUE NOT NULL,
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "roles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "organization_id" uuid REFERENCES organizations(id),
  "is_system" boolean DEFAULT false,
  "created_at" timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "role_permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "role_id" uuid REFERENCES roles(id) ON DELETE CASCADE,
  "module" text NOT NULL,
  "permission" text NOT NULL,
  "granted" boolean DEFAULT true,
  UNIQUE(role_id, module, permission)
);

-- Insertar organización por defecto
INSERT INTO organizations (id, name, slug)
VALUES (gen_random_uuid(), 'Default Org', 'default')
ON CONFLICT DO NOTHING;
```

## 6. Verificar

```bash
# Crear usuario en Supabase Auth (desde el dashboard: Authentication → Add User)
# Luego probar login:
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"tu-password"}'
```

La respuesta esperada:

```json
{
  "accessToken": "eyJ...",
  "user": {
    "id": "...",
    "email": "test@example.com",
    "name": "test",
    "roles": ["desarrollador"],
    "organizationId": "..."
  }
}
```

## Troubleshooting

| Problema | Causa probable | Solución |
|---|---|---|
| `UnauthorizedException` | Usuario no existe en Supabase Auth | Crear usuario desde Authentication → Add User |
| `User not found` en DB local | Usuario de Supabase sin registro en tabla `users` | El código lo crea automáticamente al primer login |
| Conexión rechazada | `.env` no configurado o valores incorrectos | Verificar `SUPABASE_URL` y `SUPABASE_ANON_KEY` |
| CORS error desde frontend | API URL no en allowed origins de Supabase | Settings → API → agregar `http://localhost:3000` |

---

## Migración completa a Supabase Hosted (producción)

Para migrar de PostgreSQL local a Supabase hosted al 100%:

### 1. Activar IPv4 ($4/mes)

En **Project Settings → Database → Dedicated IPv4 address**, activar el add-on.

### 2. Migrar la base de datos

Exportar desde local:
```bash
pg_dump -U inverai -h localhost -p 5432 -d inverai > backup.sql
```

Importar a Supabase:
```bash
psql "postgresql://postgres:[PASSWORD]@db.xxxxx.supabase.co:5432/postgres" -f backup.sql
```

O con Prisma:
```bash
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.xxxxx.supabase.co:5432/postgres" npx prisma db push
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.xxxxx.supabase.co:5432/postgres" npx prisma db seed
```

### 3. Configurar .env para producción

```bash
# Base de datos Supabase (IPv4 directo)
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.xxxxx.supabase.co:5432/postgres

# Auth Supabase
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOi...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...

# Desactivar mock local
NODE_ENV=production
```

### 4. Activar RLS en Supabase

En **Authentication → Policies**, o ejecutar en SQL Editor:
```sql
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
-- (repetir para cada tabla operativa)
```

### 5. Configurar CORS en Supabase

**Authentication → Settings → Additional redirect URLs**: agregar `http://localhost:3000` (dev) y la URL de producción.

### 6. Migrar usuarios existentes (si hay)

Si ya tenés usuarios en la BD local, migralos a Supabase Auth:
1. Exportar usuarios de `users` table local
2. Crearlos en Supabase **Authentication → Add User**
3. Vincular `user.id` local con `auth.users.id` de Supabase

### Checklist de migración

- [ ] IPv4 activado
- [ ] `DATABASE_URL` apunta a Supabase
- [ ] `SUPABASE_URL` y keys configuradas
- [ ] `prisma db push` ejecutado contra Supabase
- [ ] RLS activado en todas las tablas
- [ ] CORS configurado
- [ ] Login funciona con credenciales reales
- [ ] API responde con datos de Supabase
- [ ] Docker PostgreSQL local detenido (opcional)

Una vez completada la migración, la arquitectura queda:

```
Navegador → Next.js → NestJS → Supabase (PostgreSQL + Auth)
```
