-- Migration 020: add provider to agent_runs
ALTER TABLE agent_runs
ADD COLUMN IF NOT EXISTS provider TEXT;
