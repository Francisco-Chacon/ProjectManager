-- Add checkpoint column to agent_runs table
-- This stores intermediate execution state for Hermes/Pi durability

ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS checkpoint JSONB;
