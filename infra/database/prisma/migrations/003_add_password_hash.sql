-- Migration: Add password_hash to users table
-- Purpose: Enable local password authentication when Supabase Auth is not configured
-- Date: 2026-07-22

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash TEXT;

COMMENT ON COLUMN users.password_hash IS 'scrypt hash in format salt:hash (hex-encoded). NULL when Supabase Auth is used.';
