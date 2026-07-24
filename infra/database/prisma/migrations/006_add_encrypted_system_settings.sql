-- Migration 006: Add encrypted_value column to system_settings
-- for encrypting sensitive settings at rest.

ALTER TABLE system_settings
  ADD COLUMN IF NOT EXISTS encrypted_value BYTEA;

-- Encrypt existing sensitive values (placeholder — app will re-encrypt on next write)
UPDATE system_settings SET encrypted_value = NULL WHERE is_sensitive = TRUE;

COMMENT ON COLUMN system_settings.encrypted_value IS 'AES-256-GCM encrypted bytes for sensitive values. Decrypted by CryptoService.';
COMMENT ON COLUMN system_settings.is_sensitive IS 'When true, value is stored encrypted in encrypted_value and value contains only a masked placeholder.';
