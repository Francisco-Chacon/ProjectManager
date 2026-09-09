-- Migration 021: make providers.base_url optional and backfill with known presets
ALTER TABLE providers
  ALTER COLUMN base_url DROP NOT NULL;

-- Backfill empty base_url with known preset URLs (best effort, no hardcoded default)
UPDATE providers
SET base_url = CASE lower(name)
  WHEN 'openrouter' THEN 'https://openrouter.ai/api/v1'
  WHEN 'openai' THEN 'https://api.openai.com/v1'
  WHEN 'deepseek' THEN 'https://api.deepseek.com/v1'
  WHEN 'anthropic' THEN 'https://api.anthropic.com/v1'
  WHEN 'google' THEN 'https://generativelanguage.googleapis.com/v1beta'
  WHEN 'groq' THEN 'https://api.groq.com/openai/v1'
  WHEN 'together' THEN 'https://api.together.xyz/v1'
  WHEN 'nvidia' THEN 'https://integrate.api.nvidia.com/v1'
  WHEN 'ollama' THEN 'https://ollama.com/v1'
  ELSE base_url
END
WHERE base_url IS NULL OR base_url = '';
