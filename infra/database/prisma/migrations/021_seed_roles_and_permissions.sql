-- 021: Crear roles del sistema y permisos base
-- Necesario para que resolvePermissions() funcione correctamente.

-- Crear roles para la org principal
INSERT INTO roles (id, organization_id, name, description, is_system, created_at, updated_at)
SELECT gen_random_uuid(), o.id, r.name, r.description, true, now(), now()
FROM organizations o
CROSS JOIN (VALUES
  ('Root',           'Acceso total al sistema'),
  ('Administrador',  'Administración de la organización'),
  ('Desarrollador',  'Acceso a desarrollo y repositorios'),
  ('Revisor',        'Revisión de código y requerimientos'),
  ('Analista',       'Análisis y requerimientos'),
  ('Cliente',        'Acceso limitado a conversaciones')
) AS r(name, description)
WHERE o.slug = 'inversiones-de-ingenieria'
ON CONFLICT (organization_id, name) DO NOTHING;

-- Crear roles para org secundaria (seed)
INSERT INTO roles (id, organization_id, name, description, is_system, created_at, updated_at)
SELECT gen_random_uuid(), o.id, r.name, r.description, true, now(), now()
FROM organizations o
CROSS JOIN (VALUES
  ('Administrador', 'Administración de la organización')
) AS r(name, description)
WHERE o.slug = 'otra-empresa'
ON CONFLICT (organization_id, name) DO NOTHING;

-- Permiso total (*:*) para Root y Administrador
INSERT INTO role_permissions (id, role_id, module, permission, granted)
SELECT gen_random_uuid(), ro.id, '*', '*', true
FROM roles ro
WHERE ro.name IN ('Root', 'Administrador')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = ro.id AND rp.module = '*' AND rp.permission = '*'
  );
