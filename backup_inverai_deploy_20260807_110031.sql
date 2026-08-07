--
-- PostgreSQL database dump
--

\restrict g4bAOhxCgPQHbvcR7VFEfnxg6vq5soZZ4Duk26PFTj5mFWnHLcsyu9MkPvW59k8

-- Dumped from database version 16.14 (Debian 16.14-1.pgdg12+1)
-- Dumped by pg_dump version 16.14 (Debian 16.14-1.pgdg12+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

DROP POLICY IF EXISTS memberships_org_write ON public.memberships;
DROP POLICY IF EXISTS memberships_org_read ON public.memberships;
DROP POLICY IF EXISTS environments_org_write ON public.environments;
DROP POLICY IF EXISTS environments_org_read ON public.environments;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_repositories DROP CONSTRAINT IF EXISTS user_repositories_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_repositories DROP CONSTRAINT IF EXISTS user_repositories_repository_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_provider_keys DROP CONSTRAINT IF EXISTS user_provider_keys_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_provider_keys DROP CONSTRAINT IF EXISTS user_provider_keys_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.tool_calls DROP CONSTRAINT IF EXISTS tool_calls_agent_run_id_fkey;
ALTER TABLE IF EXISTS ONLY public.tasks DROP CONSTRAINT IF EXISTS tasks_requirement_id_fkey;
ALTER TABLE IF EXISTS ONLY public.tasks DROP CONSTRAINT IF EXISTS tasks_repository_id_fkey;
ALTER TABLE IF EXISTS ONLY public.tasks DROP CONSTRAINT IF EXISTS tasks_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.tasks DROP CONSTRAINT IF EXISTS tasks_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.tasks DROP CONSTRAINT IF EXISTS tasks_environment_id_fkey;
ALTER TABLE IF EXISTS ONLY public.skills DROP CONSTRAINT IF EXISTS skills_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_role_id_fkey;
ALTER TABLE IF EXISTS ONLY public.retrieval_events DROP CONSTRAINT IF EXISTS retrieval_events_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.retrieval_events DROP CONSTRAINT IF EXISTS retrieval_events_memory_id_fkey;
ALTER TABLE IF EXISTS ONLY public.requirements DROP CONSTRAINT IF EXISTS requirements_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.requirements DROP CONSTRAINT IF EXISTS requirements_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.requirements DROP CONSTRAINT IF EXISTS requirements_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.requirements DROP CONSTRAINT IF EXISTS requirements_conversation_id_fkey;
ALTER TABLE IF EXISTS ONLY public.repositories DROP CONSTRAINT IF EXISTS repositories_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.repositories DROP CONSTRAINT IF EXISTS repositories_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.pull_requests DROP CONSTRAINT IF EXISTS pull_requests_task_id_fkey;
ALTER TABLE IF EXISTS ONLY public.pull_requests DROP CONSTRAINT IF EXISTS pull_requests_repository_id_fkey;
ALTER TABLE IF EXISTS ONLY public.providers DROP CONSTRAINT IF EXISTS providers_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.provider_blocks DROP CONSTRAINT IF EXISTS provider_blocks_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.provider_blocks DROP CONSTRAINT IF EXISTS provider_blocks_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.projects DROP CONSTRAINT IF EXISTS projects_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.messages DROP CONSTRAINT IF EXISTS messages_conversation_id_fkey;
ALTER TABLE IF EXISTS ONLY public.memory_links DROP CONSTRAINT IF EXISTS memory_links_memory_id_fkey;
ALTER TABLE IF EXISTS ONLY public.memory_links DROP CONSTRAINT IF EXISTS memory_links_agent_run_id_fkey;
ALTER TABLE IF EXISTS ONLY public.memories DROP CONSTRAINT IF EXISTS memories_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.memories DROP CONSTRAINT IF EXISTS memories_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.memberships DROP CONSTRAINT IF EXISTS memberships_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.memberships DROP CONSTRAINT IF EXISTS memberships_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.graphs DROP CONSTRAINT IF EXISTS graphs_repository_id_fkey;
ALTER TABLE IF EXISTS ONLY public.graphs DROP CONSTRAINT IF EXISTS graphs_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.graphs DROP CONSTRAINT IF EXISTS graphs_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.environments DROP CONSTRAINT IF EXISTS environments_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.environments DROP CONSTRAINT IF EXISTS environments_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.documents DROP CONSTRAINT IF EXISTS documents_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.documents DROP CONSTRAINT IF EXISTS documents_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.document_chunks DROP CONSTRAINT IF EXISTS document_chunks_document_id_fkey;
ALTER TABLE IF EXISTS ONLY public.deletion_proofs DROP CONSTRAINT IF EXISTS deletion_proofs_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.conversations DROP CONSTRAINT IF EXISTS conversations_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.conversations DROP CONSTRAINT IF EXISTS conversations_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.conversations DROP CONSTRAINT IF EXISTS conversations_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.budgets DROP CONSTRAINT IF EXISTS budgets_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.audit_events DROP CONSTRAINT IF EXISTS audit_events_organization_id_fkey;
ALTER TABLE IF EXISTS ONLY public.attachments DROP CONSTRAINT IF EXISTS attachments_message_id_fkey;
ALTER TABLE IF EXISTS ONLY public.ai_models DROP CONSTRAINT IF EXISTS ai_models_provider_id_fkey;
ALTER TABLE IF EXISTS ONLY public.agent_runs DROP CONSTRAINT IF EXISTS agent_runs_task_id_fkey;
ALTER TABLE IF EXISTS ONLY public.agent_runs DROP CONSTRAINT IF EXISTS agent_runs_environment_id_fkey;
DROP INDEX IF EXISTS public.users_organization_id_idx;
DROP INDEX IF EXISTS public.users_email_key;
DROP INDEX IF EXISTS public.user_repositories_user_id_repository_id_key;
DROP INDEX IF EXISTS public.user_repositories_user_id_idx;
DROP INDEX IF EXISTS public.user_repositories_repository_id_idx;
DROP INDEX IF EXISTS public.user_provider_keys_user_id_idx;
DROP INDEX IF EXISTS public.user_provider_keys_organization_id_user_id_provider_key;
DROP INDEX IF EXISTS public.tasks_organization_id_status_idx;
DROP INDEX IF EXISTS public.system_settings_organization_id_group_key_key;
DROP INDEX IF EXISTS public.system_settings_organization_id_group_idx;
DROP INDEX IF EXISTS public.roles_organization_id_name_key;
DROP INDEX IF EXISTS public.role_permissions_role_id_module_permission_key;
DROP INDEX IF EXISTS public.role_permissions_role_id_idx;
DROP INDEX IF EXISTS public.retrieval_events_organization_id_idx;
DROP INDEX IF EXISTS public.retrieval_events_memory_id_idx;
DROP INDEX IF EXISTS public.retrieval_events_created_at_idx;
DROP INDEX IF EXISTS public.requirements_organization_id_status_idx;
DROP INDEX IF EXISTS public.requirements_organization_id_created_by_idx;
DROP INDEX IF EXISTS public.repositories_organization_id_full_name_key;
DROP INDEX IF EXISTS public.pull_requests_task_id_idx;
DROP INDEX IF EXISTS public.pull_requests_repository_id_idx;
DROP INDEX IF EXISTS public.providers_organization_id_idx;
DROP INDEX IF EXISTS public.provider_blocks_organization_id_user_id_provider_key;
DROP INDEX IF EXISTS public.projects_organization_id_slug_key;
DROP INDEX IF EXISTS public.organizations_slug_key;
DROP INDEX IF EXISTS public.notifications_user_id_read_idx;
DROP INDEX IF EXISTS public.notifications_organization_id_created_at_idx;
DROP INDEX IF EXISTS public.messages_conversation_id_idx;
DROP INDEX IF EXISTS public.memory_links_memory_id_idx;
DROP INDEX IF EXISTS public.memory_links_agent_run_id_idx;
DROP INDEX IF EXISTS public.memories_organization_id_project_id_type_idx;
DROP INDEX IF EXISTS public.idx_tasks_environment_id;
DROP INDEX IF EXISTS public.idx_memberships_user_id;
DROP INDEX IF EXISTS public.idx_memberships_organization_id;
DROP INDEX IF EXISTS public.idx_environments_project_id;
DROP INDEX IF EXISTS public.idx_environments_organization_id;
DROP INDEX IF EXISTS public.idx_agent_runs_environment_id;
DROP INDEX IF EXISTS public.graphs_repository_id_commit_sha_idx;
DROP INDEX IF EXISTS public.graphs_organization_id_project_id_repository_id_idx;
DROP INDEX IF EXISTS public.deletion_proofs_resource_type_resource_id_idx;
DROP INDEX IF EXISTS public.deletion_proofs_organization_id_idx;
DROP INDEX IF EXISTS public.conversations_organization_id_user_id_idx;
DROP INDEX IF EXISTS public.conversations_organization_id_status_idx;
DROP INDEX IF EXISTS public.budgets_organization_id_user_id_idx;
DROP INDEX IF EXISTS public.audit_events_task_id_idx;
DROP INDEX IF EXISTS public.audit_events_organization_id_created_at_idx;
DROP INDEX IF EXISTS public.audit_events_correlation_id_idx;
DROP INDEX IF EXISTS public.ai_models_provider_id_idx;
DROP INDEX IF EXISTS public.agent_runs_task_id_idx;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.user_repositories DROP CONSTRAINT IF EXISTS user_repositories_pkey;
ALTER TABLE IF EXISTS ONLY public.user_provider_keys DROP CONSTRAINT IF EXISTS user_provider_keys_pkey;
ALTER TABLE IF EXISTS ONLY public.memberships DROP CONSTRAINT IF EXISTS uq_memberships_user_org;
ALTER TABLE IF EXISTS ONLY public.environments DROP CONSTRAINT IF EXISTS uq_environments_org_project_name;
ALTER TABLE IF EXISTS ONLY public.tool_calls DROP CONSTRAINT IF EXISTS tool_calls_pkey;
ALTER TABLE IF EXISTS ONLY public.tasks DROP CONSTRAINT IF EXISTS tasks_pkey;
ALTER TABLE IF EXISTS ONLY public.system_settings DROP CONSTRAINT IF EXISTS system_settings_pkey;
ALTER TABLE IF EXISTS ONLY public.skills DROP CONSTRAINT IF EXISTS skills_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_pkey;
ALTER TABLE IF EXISTS ONLY public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_pkey;
ALTER TABLE IF EXISTS ONLY public.retrieval_events DROP CONSTRAINT IF EXISTS retrieval_events_pkey;
ALTER TABLE IF EXISTS ONLY public.requirements DROP CONSTRAINT IF EXISTS requirements_pkey;
ALTER TABLE IF EXISTS ONLY public.repositories DROP CONSTRAINT IF EXISTS repositories_pkey;
ALTER TABLE IF EXISTS ONLY public.pull_requests DROP CONSTRAINT IF EXISTS pull_requests_pkey;
ALTER TABLE IF EXISTS ONLY public.providers DROP CONSTRAINT IF EXISTS providers_pkey;
ALTER TABLE IF EXISTS ONLY public.provider_blocks DROP CONSTRAINT IF EXISTS provider_blocks_pkey;
ALTER TABLE IF EXISTS ONLY public.projects DROP CONSTRAINT IF EXISTS projects_pkey;
ALTER TABLE IF EXISTS ONLY public.organizations DROP CONSTRAINT IF EXISTS organizations_pkey;
ALTER TABLE IF EXISTS ONLY public.notifications DROP CONSTRAINT IF EXISTS notifications_pkey;
ALTER TABLE IF EXISTS ONLY public.messages DROP CONSTRAINT IF EXISTS messages_pkey;
ALTER TABLE IF EXISTS ONLY public.memory_links DROP CONSTRAINT IF EXISTS memory_links_pkey;
ALTER TABLE IF EXISTS ONLY public.memories DROP CONSTRAINT IF EXISTS memories_pkey;
ALTER TABLE IF EXISTS ONLY public.memberships DROP CONSTRAINT IF EXISTS memberships_pkey;
ALTER TABLE IF EXISTS ONLY public.graphs DROP CONSTRAINT IF EXISTS graphs_pkey;
ALTER TABLE IF EXISTS ONLY public.environments DROP CONSTRAINT IF EXISTS environments_pkey;
ALTER TABLE IF EXISTS ONLY public.documents DROP CONSTRAINT IF EXISTS documents_pkey;
ALTER TABLE IF EXISTS ONLY public.document_chunks DROP CONSTRAINT IF EXISTS document_chunks_pkey;
ALTER TABLE IF EXISTS ONLY public.deletion_proofs DROP CONSTRAINT IF EXISTS deletion_proofs_pkey;
ALTER TABLE IF EXISTS ONLY public.conversations DROP CONSTRAINT IF EXISTS conversations_pkey;
ALTER TABLE IF EXISTS ONLY public.component_registry DROP CONSTRAINT IF EXISTS component_registry_pkey;
ALTER TABLE IF EXISTS ONLY public.budgets DROP CONSTRAINT IF EXISTS budgets_pkey;
ALTER TABLE IF EXISTS ONLY public.audit_events DROP CONSTRAINT IF EXISTS audit_events_pkey;
ALTER TABLE IF EXISTS ONLY public.attachments DROP CONSTRAINT IF EXISTS attachments_pkey;
ALTER TABLE IF EXISTS ONLY public.ai_models DROP CONSTRAINT IF EXISTS ai_models_pkey;
ALTER TABLE IF EXISTS ONLY public.agent_runs DROP CONSTRAINT IF EXISTS agent_runs_pkey;
DROP TABLE IF EXISTS public.users;
DROP TABLE IF EXISTS public.user_repositories;
DROP TABLE IF EXISTS public.user_provider_keys;
DROP TABLE IF EXISTS public.tool_calls;
DROP TABLE IF EXISTS public.tasks;
DROP TABLE IF EXISTS public.system_settings;
DROP TABLE IF EXISTS public.skills;
DROP TABLE IF EXISTS public.roles;
DROP TABLE IF EXISTS public.role_permissions;
DROP TABLE IF EXISTS public.retrieval_events;
DROP TABLE IF EXISTS public.requirements;
DROP TABLE IF EXISTS public.repositories;
DROP TABLE IF EXISTS public.pull_requests;
DROP TABLE IF EXISTS public.providers;
DROP TABLE IF EXISTS public.provider_blocks;
DROP TABLE IF EXISTS public.projects;
DROP TABLE IF EXISTS public.organizations;
DROP TABLE IF EXISTS public.notifications;
DROP TABLE IF EXISTS public.messages;
DROP TABLE IF EXISTS public.memory_links;
DROP TABLE IF EXISTS public.memories;
DROP TABLE IF EXISTS public.memberships;
DROP TABLE IF EXISTS public.graphs;
DROP TABLE IF EXISTS public.environments;
DROP TABLE IF EXISTS public.documents;
DROP TABLE IF EXISTS public.document_chunks;
DROP TABLE IF EXISTS public.deletion_proofs;
DROP TABLE IF EXISTS public.conversations;
DROP TABLE IF EXISTS public.component_registry;
DROP TABLE IF EXISTS public.budgets;
DROP TABLE IF EXISTS public.audit_events;
DROP TABLE IF EXISTS public.attachments;
DROP TABLE IF EXISTS public.ai_models;
DROP TABLE IF EXISTS public.agent_runs;
DROP EXTENSION IF EXISTS vector;
--
-- Name: vector; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;


--
-- Name: EXTENSION vector; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION vector IS 'vector data type and ivfflat and hnsw access methods';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: agent_runs; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.agent_runs (
    id text NOT NULL,
    task_id text NOT NULL,
    run_id text NOT NULL,
    agent_type text NOT NULL,
    model text NOT NULL,
    skills jsonb DEFAULT '[]'::jsonb NOT NULL,
    tools jsonb DEFAULT '[]'::jsonb NOT NULL,
    prompt_tokens integer DEFAULT 0 NOT NULL,
    completion_tokens integer DEFAULT 0 NOT NULL,
    total_tokens integer DEFAULT 0 NOT NULL,
    cost numeric(10,6) DEFAULT 0 NOT NULL,
    status text DEFAULT 'running'::text NOT NULL,
    started_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    finished_at timestamp(3) without time zone,
    checkpoint jsonb,
    artifacts jsonb DEFAULT '[]'::jsonb NOT NULL,
    error text,
    environment_id text
);


ALTER TABLE public.agent_runs OWNER TO inverai;

--
-- Name: ai_models; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.ai_models (
    id text NOT NULL,
    provider_id text NOT NULL,
    name text NOT NULL,
    variant text DEFAULT 'default'::text NOT NULL,
    type text NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    cost_per_1k numeric(10,6) DEFAULT 0 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.ai_models OWNER TO inverai;

--
-- Name: attachments; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.attachments (
    id text NOT NULL,
    message_id text NOT NULL,
    file_name text NOT NULL,
    mime_type text NOT NULL,
    size integer NOT NULL,
    storage_key text NOT NULL,
    hash text,
    classification text DEFAULT 'internal'::text NOT NULL,
    status text DEFAULT 'uploading'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.attachments OWNER TO inverai;

--
-- Name: audit_events; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.audit_events (
    id text NOT NULL,
    organization_id text NOT NULL,
    project_id text,
    task_id text,
    run_id text,
    user_id text,
    action text NOT NULL,
    resource_type text NOT NULL,
    resource_id text,
    old_value jsonb,
    new_value jsonb,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    correlation_id text,
    ip_address text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.audit_events OWNER TO inverai;

--
-- Name: budgets; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.budgets (
    id text NOT NULL,
    organization_id text NOT NULL,
    user_id text,
    name text NOT NULL,
    amount numeric(10,2) NOT NULL,
    period text NOT NULL,
    used numeric(10,2) DEFAULT 0 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.budgets OWNER TO inverai;

--
-- Name: component_registry; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.component_registry (
    id text NOT NULL,
    name text NOT NULL,
    repository_url text NOT NULL,
    license text,
    version_or_commit text NOT NULL,
    hash text,
    maintainer text,
    status text DEFAULT 'pending'::text NOT NULL,
    review_date timestamp(3) without time zone,
    vulnerability_status text,
    update_mechanism text,
    rollback_strategy text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.component_registry OWNER TO inverai;

--
-- Name: conversations; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.conversations (
    id text NOT NULL,
    organization_id text NOT NULL,
    project_id text,
    user_id text NOT NULL,
    title text,
    model text DEFAULT 'openai/gpt-4o'::text,
    status text DEFAULT 'active'::text NOT NULL,
    correlation_id text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.conversations OWNER TO inverai;

--
-- Name: deletion_proofs; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.deletion_proofs (
    id text NOT NULL,
    resource_type text NOT NULL,
    resource_id text NOT NULL,
    organization_id text NOT NULL,
    content_hash text NOT NULL,
    deleted_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deletion_key text NOT NULL
);


ALTER TABLE public.deletion_proofs OWNER TO inverai;

--
-- Name: document_chunks; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.document_chunks (
    id text NOT NULL,
    document_id text NOT NULL,
    sequence integer NOT NULL,
    content text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    checksum text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    embedding public.vector(1536)
);


ALTER TABLE public.document_chunks OWNER TO inverai;

--
-- Name: documents; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.documents (
    id text NOT NULL,
    organization_id text NOT NULL,
    project_id text NOT NULL,
    file_name text NOT NULL,
    mime_type text NOT NULL,
    size integer NOT NULL,
    storage_key text NOT NULL,
    hash text,
    classification text DEFAULT 'internal'::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.documents OWNER TO inverai;

--
-- Name: environments; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.environments (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    organization_id text NOT NULL,
    project_id text,
    name character varying(50) NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.environments OWNER TO inverai;

--
-- Name: graphs; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.graphs (
    id text NOT NULL,
    organization_id text NOT NULL,
    project_id text NOT NULL,
    repository_id text NOT NULL,
    commit_sha text NOT NULL,
    node_count integer DEFAULT 0 NOT NULL,
    edge_count integer DEFAULT 0 NOT NULL,
    inference_count integer DEFAULT 0 NOT NULL,
    storage_key text NOT NULL,
    visualization text,
    status text DEFAULT 'completed'::text NOT NULL,
    generated_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.graphs OWNER TO inverai;

--
-- Name: memberships; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.memberships (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    user_id text NOT NULL,
    organization_id text NOT NULL,
    roles jsonb DEFAULT '[]'::jsonb NOT NULL,
    is_primary boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.memberships OWNER TO inverai;

--
-- Name: memories; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.memories (
    id text NOT NULL,
    organization_id text NOT NULL,
    project_id text NOT NULL,
    repository_id text,
    type text NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    source text,
    source_version text,
    author text,
    data_classification text DEFAULT 'internal'::text NOT NULL,
    confidence text DEFAULT 'medium'::text NOT NULL,
    status text DEFAULT 'captured'::text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    expires_at timestamp(3) without time zone,
    search_text text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    embedding public.vector(1536)
);


ALTER TABLE public.memories OWNER TO inverai;

--
-- Name: memory_links; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.memory_links (
    id text NOT NULL,
    memory_id text NOT NULL,
    agent_run_id text NOT NULL,
    was_useful boolean,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.memory_links OWNER TO inverai;

--
-- Name: messages; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.messages (
    id text NOT NULL,
    conversation_id text NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.messages OWNER TO inverai;

--
-- Name: notifications; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.notifications (
    id text NOT NULL,
    organization_id text NOT NULL,
    user_id text NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    "resourceType" text,
    "resourceId" text,
    read boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.notifications OWNER TO inverai;

--
-- Name: organizations; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.organizations (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    plan text DEFAULT 'free'::text NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.organizations OWNER TO inverai;

--
-- Name: projects; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.projects (
    id text NOT NULL,
    organization_id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    status text DEFAULT 'active'::text NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.projects OWNER TO inverai;

--
-- Name: provider_blocks; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.provider_blocks (
    id text NOT NULL,
    organization_id text NOT NULL,
    user_id text NOT NULL,
    provider text NOT NULL,
    blocked_by text,
    reason text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.provider_blocks OWNER TO inverai;

--
-- Name: providers; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.providers (
    id text NOT NULL,
    organization_id text NOT NULL,
    name text NOT NULL,
    base_url text NOT NULL,
    api_key_encrypted bytea,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    locked boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.providers OWNER TO inverai;

--
-- Name: pull_requests; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.pull_requests (
    id text NOT NULL,
    task_id text NOT NULL,
    repository_id text NOT NULL,
    github_pr_number integer NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    branch text NOT NULL,
    base_branch text NOT NULL,
    files jsonb DEFAULT '[]'::jsonb NOT NULL,
    checks_status text,
    status text DEFAULT 'open'::text NOT NULL,
    url text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.pull_requests OWNER TO inverai;

--
-- Name: repositories; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.repositories (
    id text NOT NULL,
    organization_id text NOT NULL,
    project_id text NOT NULL,
    github_id integer NOT NULL,
    full_name text NOT NULL,
    url text NOT NULL,
    default_branch text DEFAULT 'main'::text NOT NULL,
    is_authorized boolean DEFAULT false NOT NULL,
    platform text DEFAULT 'github'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.repositories OWNER TO inverai;

--
-- Name: requirements; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.requirements (
    id text NOT NULL,
    organization_id text NOT NULL,
    project_id text,
    conversation_id text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    scope text,
    acceptance_criteria jsonb DEFAULT '[]'::jsonb NOT NULL,
    priority text DEFAULT 'medium'::text NOT NULL,
    impact text,
    status text DEFAULT 'draft'::text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    linked_issue integer,
    linked_issue_url text,
    created_by text NOT NULL,
    approved_by text,
    approved_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.requirements OWNER TO inverai;

--
-- Name: retrieval_events; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.retrieval_events (
    id text NOT NULL,
    memory_id text NOT NULL,
    organization_id text NOT NULL,
    query text,
    context text,
    relevance_score double precision,
    was_useful boolean,
    source text DEFAULT 'retrieve'::text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.retrieval_events OWNER TO inverai;

--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.role_permissions (
    id text NOT NULL,
    role_id text NOT NULL,
    module text NOT NULL,
    permission text NOT NULL,
    granted boolean DEFAULT false NOT NULL
);


ALTER TABLE public.role_permissions OWNER TO inverai;

--
-- Name: roles; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.roles (
    id text NOT NULL,
    organization_id text NOT NULL,
    name text NOT NULL,
    description text,
    is_system boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.roles OWNER TO inverai;

--
-- Name: skills; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.skills (
    id text NOT NULL,
    organization_id text NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    source text,
    source_url text,
    source_commit text,
    status text DEFAULT 'draft'::text NOT NULL,
    tools jsonb DEFAULT '[]'::jsonb NOT NULL,
    permissions jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_by text,
    reviewed_by text,
    approved_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.skills OWNER TO inverai;

--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.system_settings (
    id text NOT NULL,
    organization_id text NOT NULL,
    "group" text NOT NULL,
    key text NOT NULL,
    value text NOT NULL,
    encrypted_value bytea,
    type text DEFAULT 'string'::text NOT NULL,
    is_sensitive boolean DEFAULT false NOT NULL,
    label text,
    description text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.system_settings OWNER TO inverai;

--
-- Name: tasks; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.tasks (
    id text NOT NULL,
    organization_id text NOT NULL,
    project_id text NOT NULL,
    repository_id text NOT NULL,
    requirement_id text,
    type text DEFAULT 'modification'::text NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    branch text,
    source_branch text,
    target_branch text,
    base_commit text,
    plan jsonb,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    limits jsonb DEFAULT '{}'::jsonb NOT NULL,
    correlation_id text NOT NULL,
    created_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    environment_id text
);


ALTER TABLE public.tasks OWNER TO inverai;

--
-- Name: tool_calls; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.tool_calls (
    id text NOT NULL,
    agent_run_id text NOT NULL,
    tool_name text NOT NULL,
    input jsonb NOT NULL,
    output jsonb,
    status text DEFAULT 'success'::text NOT NULL,
    duration_ms integer DEFAULT 0 NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.tool_calls OWNER TO inverai;

--
-- Name: user_provider_keys; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.user_provider_keys (
    id text NOT NULL,
    organization_id text NOT NULL,
    user_id text NOT NULL,
    provider text NOT NULL,
    label text DEFAULT ''::text NOT NULL,
    api_key_encrypted bytea NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.user_provider_keys OWNER TO inverai;

--
-- Name: user_repositories; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.user_repositories (
    id text NOT NULL,
    user_id text NOT NULL,
    repository_id text NOT NULL,
    permission text DEFAULT 'read'::text NOT NULL,
    created_by text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.user_repositories OWNER TO inverai;

--
-- Name: users; Type: TABLE; Schema: public; Owner: inverai
--

CREATE TABLE public.users (
    id text NOT NULL,
    organization_id text NOT NULL,
    email text NOT NULL,
    name text,
    avatar_url text,
    password_hash text,
    must_change_password boolean DEFAULT true NOT NULL,
    token_version integer DEFAULT 0 NOT NULL,
    temp_password_expires_at timestamp(3) without time zone,
    roles jsonb DEFAULT '[]'::jsonb NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    reset_token text,
    reset_token_expires_at timestamp(3) without time zone
);


ALTER TABLE public.users OWNER TO inverai;

--
-- Data for Name: agent_runs; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.agent_runs (id, task_id, run_id, agent_type, model, skills, tools, prompt_tokens, completion_tokens, total_tokens, cost, status, started_at, finished_at, checkpoint, artifacts, error, environment_id) FROM stdin;
bf0dd433-f463-4458-ad31-b3ede24c0280	1775ebef-647e-46f7-a066-d1fd465e382f	764aa30e-7dbf-464b-b169-2d58d68a714c	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 03:32:10.147	2026-07-28 03:32:10.727	\N	[]	Could not get base branch SHA: Not Found - https://docs.github.com/rest/git/refs#get-a-reference	\N
4e55ee1b-a1ce-4fe5-9c43-fb5b3512cc74	830efb5b-fd06-42de-b1ca-7601865cbaeb	10a9e3db-8457-4c93-a332-28ad7df80497	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 04:46:32.42	2026-07-28 04:46:32.861	\N	[]	Could not get base branch SHA: `INVERING-DEV` forbids access via a personal access token (classic). Please use a GitHub App, OAuth App, or a personal access token with fine-grained permissions. - https://docs.github.com/rest/git/refs#get-a-reference	\N
2138787d-dab6-4633-ba17-6d6dcfe09a69	adf91c1f-b33c-4fc5-8661-a35c5afa3721	2079e320-60e1-4112-9497-1ce2f70e4135	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 04:53:30.269	2026-07-28 04:53:30.853	\N	[]	Could not create branch agent/adf91c1f-b33c-4fc5-8661-a35c5afa3721-1785214410269: Resource not accessible by personal access token - https://docs.github.com/rest/git/refs#create-a-reference	\N
2c719fbc-4599-4668-ac6f-86616abe0a39	8f92cca1-f03c-41f2-aea8-832c1b29c490	481c1a0b-596c-46ff-bd63-15f9f2afd5ec	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 05:03:24.164	2026-07-28 05:03:27.231	{"phase": "runtime.start", "context": {"branch": "agent/8f92cca1-f03c-41f2-aea8-832c1b29c490-1785215004164", "baseSha": "38e66ba05c033b87ffc9da422cba07648ae7c7c7", "runtimeName": "opencode", "timeoutSeconds": 600, "maxBudgetInCents": 9968}, "startedAt": "2026-07-28T05:03:25.468Z", "updatedAt": "2026-07-28T05:03:25.468Z"}	[]	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"error":"OpenCode install failed: npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n","taskId":"8f92cca1-f03c-41f2-aea8-832c1b29c490","runId":"481c1a0b-596c-46ff-bd63-15f9f2afd5ec","installOutput":"","installError":"npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n"}	\N
b0c1cb2d-1fb1-45c3-9b46-153efae9ce92	8eb990e7-3e8e-4750-be73-9c9bcd381ada	5a33043e-c5b0-481d-bb43-0cc8dcd970d8	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 05:02:32.95	2026-07-28 05:02:37.413	{"phase": "runtime.start", "context": {"branch": "agent/8eb990e7-3e8e-4750-be73-9c9bcd381ada-1785214952950", "baseSha": "38e66ba05c033b87ffc9da422cba07648ae7c7c7", "runtimeName": "opencode", "timeoutSeconds": 600, "maxBudgetInCents": 9968}, "startedAt": "2026-07-28T05:02:34.546Z", "updatedAt": "2026-07-28T05:02:34.546Z"}	[]	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"error":"OpenCode install failed: npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm notice\\nnpm notice New major version of npm available! 10.8.2 -> 12.0.1\\nnpm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.1\\nnpm notice To update run: npm install -g npm@12.0.1\\nnpm notice\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n","taskId":"8eb990e7-3e8e-4750-be73-9c9bcd381ada","runId":"5a33043e-c5b0-481d-bb43-0cc8dcd970d8","installOutput":"","installError":"npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm notice\\nnpm notice New major version of npm available! 10.8.2 -> 12.0.1\\nnpm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.1\\nnpm notice To update run: npm install -g npm@12.0.1\\nnpm notice\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n"}	\N
000a4c7b-ad66-4713-b8ec-5640c20e0afc	d77d9731-f06b-4e70-8025-40a60e2e2c15	0f4e043f-4c85-4d46-b1e3-610896c8940c	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 04:55:28.66	2026-07-28 04:55:30.856	{"phase": "runtime.start", "context": {"branch": "agent/d77d9731-f06b-4e70-8025-40a60e2e2c15-1785214528660", "baseSha": "38e66ba05c033b87ffc9da422cba07648ae7c7c7", "runtimeName": "opencode", "timeoutSeconds": 600, "maxBudgetInCents": 9968}, "startedAt": "2026-07-28T04:55:30.397Z", "updatedAt": "2026-07-28T04:55:30.397Z"}	[]	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"error":"(HTTP code 403) unexpected - <html><body><h1>403 Forbidden</h1>\\nRequest forbidden by administrative rules.\\n</body></html>\\n\\n ","taskId":"d77d9731-f06b-4e70-8025-40a60e2e2c15","runId":"0f4e043f-4c85-4d46-b1e3-610896c8940c"}	\N
e8313aa2-9ced-418f-ac5e-c1011f6e67f8	890360bb-83bb-4934-a54f-779cf36731cb	c780f0bc-a10c-4648-bfcc-d8f7768a03f2	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 04:56:34.37	2026-07-28 04:56:37.956	{"phase": "runtime.start", "context": {"branch": "agent/890360bb-83bb-4934-a54f-779cf36731cb-1785214594370", "baseSha": "38e66ba05c033b87ffc9da422cba07648ae7c7c7", "runtimeName": "opencode", "timeoutSeconds": 600, "maxBudgetInCents": 9968}, "startedAt": "2026-07-28T04:56:36.042Z", "updatedAt": "2026-07-28T04:56:36.042Z"}	[]	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"error":"OpenCode install failed: npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm notice\\nnpm notice New major version of npm available! 10.8.2 -> 12.0.1\\nnpm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.1\\nnpm notice To update run: npm install -g npm@12.0.1\\nnpm notice\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n","taskId":"890360bb-83bb-4934-a54f-779cf36731cb","runId":"c780f0bc-a10c-4648-bfcc-d8f7768a03f2","installOutput":"","installError":"npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm notice\\nnpm notice New major version of npm available! 10.8.2 -> 12.0.1\\nnpm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.1\\nnpm notice To update run: npm install -g npm@12.0.1\\nnpm notice\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n"}	\N
0fbb6f7b-9037-48d7-9e15-b52bf3513f17	864cbe3d-0eac-445c-9bcb-88917f31cd7d	f250bd09-951e-4547-b402-b8747b3f76fb	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 05:06:08.767	2026-07-28 05:06:10.782	{"phase": "runtime.start", "context": {"branch": "agent/864cbe3d-0eac-445c-9bcb-88917f31cd7d-1785215168767", "baseSha": "38e66ba05c033b87ffc9da422cba07648ae7c7c7", "runtimeName": "opencode", "timeoutSeconds": 600, "maxBudgetInCents": 9968}, "startedAt": "2026-07-28T05:06:10.108Z", "updatedAt": "2026-07-28T05:06:10.108Z"}	[]	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"taskId":"864cbe3d-0eac-445c-9bcb-88917f31cd7d","runId":"f250bd09-951e-4547-b402-b8747b3f76fb","status":"failed","exitCode":127,"rawOutput":"OCI runtime exec failed: exec failed: unable to start container process: exec: \\"opencode\\": executable file not found in $PATH\\r\\n","stdout":"OCI runtime exec failed: exec failed: unable to start container process: exec: \\"opencode\\": executable file not found in $PATH\\r\\n","stderr":"","executionTimeMs":61,"wasTimedOut":false}	\N
83064069-4d9b-40c1-84d1-b5772adb56c2	a9e0a791-0c78-44f5-90f8-ab6d60b2b093	f5505b74-8bfa-4058-869c-b916adbf753c	opencode	gpt-4o	[]	[]	0	0	0	0.000000	failed	2026-07-28 05:09:33.203	2026-07-28 05:09:39.924	{"phase": "runtime.complete", "context": {"fileCount": 1, "totalCost": 0, "totalTokens": 100}, "startedAt": "2026-07-28T05:09:34.668Z", "updatedAt": "2026-07-28T05:09:34.668Z"}	[]	PR creation failed: Validation Failed: {"resource":"PullRequest","field":"base","code":"invalid"} - https://docs.github.com/rest/pulls/pulls#create-a-pull-request	\N
3480098d-445b-4aad-a6da-298f332b1658	d7ba1254-0419-43a6-8ed1-b05ef8ef8ad5	905753c7-71c1-4def-b3a5-30e22dd3661e	opencode	gpt-4o	[]	[]	0	0	100	0.000000	completed	2026-07-28 05:12:53.905	2026-07-28 05:13:01.582	{"phase": "runtime.complete", "context": {"fileCount": 1, "totalCost": 0, "totalTokens": 100}, "startedAt": "2026-07-28T05:12:55.867Z", "updatedAt": "2026-07-28T05:12:55.867Z"}	{"prUrl": "https://github.com/Francisco-Chacon/AOK/pull/1", "summary": "Task executed successfully (stub mode)", "prNumber": 1, "durationMs": 500, "fileOperations": [{"path": "README.md", "content": "# Test\\n\\nUpdated by InverAI agent.\\n", "operation": "create"}]}	\N	\N
\.


--
-- Data for Name: ai_models; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.ai_models (id, provider_id, name, variant, type, config, cost_per_1k, status, created_at, updated_at) FROM stdin;
seed-model-gpt4o	seed-openrouter	openai/gpt-4o	latest	chat	{"maxTokens": 16384, "capabilities": ["chat", "function_calling", "vision"], "contextWindow": 128000}	0.005000	active	2026-07-26 17:30:32.699	2026-07-26 17:30:32.699
\.


--
-- Data for Name: attachments; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.attachments (id, message_id, file_name, mime_type, size, storage_key, hash, classification, status, created_at) FROM stdin;
\.


--
-- Data for Name: audit_events; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.audit_events (id, organization_id, project_id, task_id, run_id, user_id, action, resource_type, resource_id, old_value, new_value, metadata, correlation_id, ip_address, created_at) FROM stdin;
1979f504-bf6f-4205-8366-1750e2a6a07e	31e3c99a-d6af-4709-8a1d-e657213e5ba0	\N	\N	\N	a01	seed.created	organization	31e3c99a-d6af-4709-8a1d-e657213e5ba0	\N	\N	{"seed": true}	\N	\N	2026-07-26 17:30:32.751
e94e7c86-ce50-48b9-85a6-9368f6de013e	31e3c99a-d6af-4709-8a1d-e657213e5ba0	\N	\N	\N	a01	user.created	user	a01	\N	\N	{"seed": true}	\N	\N	2026-07-26 17:30:32.751
11f58312-b518-4cf8-8072-7d1986fa3baa	00000000-0000-0000-0000-000000000001	\N	\N	\N	a01	user.password_reset	user	a01	\N	\N	{"source": "forgot_password"}	\N	\N	2026-07-27 20:58:49.043
\.


--
-- Data for Name: budgets; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.budgets (id, organization_id, user_id, name, amount, period, used, status, created_at, updated_at) FROM stdin;
seed-budget-org	31e3c99a-d6af-4709-8a1d-e657213e5ba0	\N	Presupuesto mensual	5000.00	monthly	0.00	active	2026-07-26 17:30:32.707	2026-07-26 17:30:32.707
budget-inverai	00000000-0000-0000-0000-000000000001	\N	Presupuesto InverAI	10000.00	monthly	32.00	active	2026-07-26 18:04:56.796	2026-07-28 05:12:55.879
\.


--
-- Data for Name: component_registry; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.component_registry (id, name, repository_url, license, version_or_commit, hash, maintainer, status, review_date, vulnerability_status, update_mechanism, rollback_strategy, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: conversations; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.conversations (id, organization_id, project_id, user_id, title, model, status, correlation_id, created_at, updated_at) FROM stdin;
da4f5cb4-f082-465f-8842-52e2f912b72e	31e3c99a-d6af-4709-8a1d-e657213e5ba0	b66ea6c7-32de-4d86-800a-82384498f86d	92b85e70-1c32-4519-9104-5fe7ec506bf7	Agregar endpoint de busqueda	openai/gpt-4o	active	\N	2026-07-26 17:30:32.735	2026-07-26 17:30:32.735
134e58f0-c2c2-4c04-a7af-39e2f70bea24	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	a01	Test IA	nvidia/nemotron-3-ultra-550b-a55b:free	active	\N	2026-07-26 17:58:39.297	2026-07-26 18:05:31.953
1dccc9e5-6473-45a9-a54e-6d58de7ca95c	00000000-0000-0000-0000-000000000001	\N	a01	Nueva conversación	nvidia/nemotron-3-ultra-550b-a55b:free	active	\N	2026-07-28 02:09:59.592	2026-07-28 02:10:54.378
35e11f35-c2a7-4a88-848b-6b34ae40e8cd	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	a01	Test	openai/gpt-4o	active	\N	2026-07-28 02:13:48.585	2026-07-28 02:13:48.585
6ac5c773-6bac-45cc-9b80-2d605da7f6c9	00000000-0000-0000-0000-000000000001	\N	a01	Nueva conversación	nvidia/nemotron-3-ultra-550b-a55b:free	active	\N	2026-07-28 02:18:19.326	2026-07-28 02:18:38.279
2f89cd32-d336-4228-b585-e8fb878b0d85	00000000-0000-0000-0000-000000000001	\N	a01	Test AI	nvidia/nemotron-3-ultra-550b-a55b:free	active	\N	2026-07-28 02:22:04.528	2026-07-28 02:24:10.052
9d15984e-83af-49e4-ad35-952b28aeaabd	00000000-0000-0000-0000-000000000001	\N	a01	Notificaciones push	nvidia/nemotron-3-ultra-550b-a55b:free	active	\N	2026-07-28 02:39:17.89	2026-07-28 02:39:17.945
44ed1b1b-8377-44b3-a97a-25088f83832c	00000000-0000-0000-0000-000000000001	\N	a01	Nueva conversación	openai/gpt-4o	active	\N	2026-07-28 04:31:28.34	2026-07-28 04:31:28.34
07a9c423-9581-4379-8228-91d900cbbeb0	00000000-0000-0000-0000-000000000001	\N	a01	Requerimiento del sistema InverAI	nvidia/nemotron-3-ultra-550b-a55b:free	active	\N	2026-07-28 04:32:05.528	2026-07-28 04:32:05.569
\.


--
-- Data for Name: deletion_proofs; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.deletion_proofs (id, resource_type, resource_id, organization_id, content_hash, deleted_at, deletion_key) FROM stdin;
\.


--
-- Data for Name: document_chunks; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.document_chunks (id, document_id, sequence, content, metadata, checksum, created_at, embedding) FROM stdin;
\.


--
-- Data for Name: documents; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.documents (id, organization_id, project_id, file_name, mime_type, size, storage_key, hash, classification, status, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: environments; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.environments (id, organization_id, project_id, name, config, created_at, updated_at) FROM stdin;
4ddcd1aa-8566-44f5-bb75-d4f8780ea91e	4a7892c4-3756-4f6a-81e8-93a753c6273a	6a889338-ddc6-44ab-a71a-37f122d6ab10	development	{}	2026-08-03 18:23:22.941704+00	2026-08-03 18:23:22.941704+00
bdecbf35-5440-44db-b42a-3e8da373eb0f	00000000-0000-0000-0000-000000000001	d1795cfc-5e84-4e0b-a195-037e94406c6f	development	{}	2026-08-03 18:23:22.941704+00	2026-08-03 18:23:22.941704+00
68804f3a-5d8d-42da-a65d-82bb096a35d4	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	development	{}	2026-08-03 18:23:22.941704+00	2026-08-03 18:23:22.941704+00
1555e157-9077-4155-8a22-7241d79233f7	4a7892c4-3756-4f6a-81e8-93a753c6273a	6a889338-ddc6-44ab-a71a-37f122d6ab10	staging	{}	2026-08-03 18:23:22.94731+00	2026-08-03 18:23:22.94731+00
0310f561-2f0c-4314-a27b-a764955af9f8	00000000-0000-0000-0000-000000000001	d1795cfc-5e84-4e0b-a195-037e94406c6f	staging	{}	2026-08-03 18:23:22.94731+00	2026-08-03 18:23:22.94731+00
5e876e7c-7723-40ba-93fa-3535a99975d5	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	staging	{}	2026-08-03 18:23:22.94731+00	2026-08-03 18:23:22.94731+00
\.


--
-- Data for Name: graphs; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.graphs (id, organization_id, project_id, repository_id, commit_sha, node_count, edge_count, inference_count, storage_key, visualization, status, generated_at, created_at) FROM stdin;
54f103c5-83e9-455c-968b-55780ffa8cf6	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	06656c4e6c30edf6274e86fe0846b1db251dc43e	0	0	0		\N	failed	2026-07-28 05:13:01.648	2026-07-28 05:13:01.648
\.


--
-- Data for Name: memberships; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.memberships (id, user_id, organization_id, roles, is_primary, created_at, updated_at) FROM stdin;
e2ba313b-634b-4d17-ac92-9fdfd2c6a962	a02	00000000-0000-0000-0000-000000000001	["Desarrollador"]	t	2026-07-24 18:37:27.09+00	2026-08-03 18:23:22.899064+00
9acdac65-3edb-4296-a1e3-febf8b61838b	8a7024d0-56c8-4207-8bd0-ac444586cdb6	4a7892c4-3756-4f6a-81e8-93a753c6273a	["Administrador"]	t	2026-07-26 17:30:32.65+00	2026-08-03 18:23:22.899064+00
0137904d-e675-4b83-bc90-18f9afd882bc	a01	00000000-0000-0000-0000-000000000001	["Root", "Administrador"]	t	2026-07-24 18:37:27.09+00	2026-08-03 18:23:22.899064+00
9d62c2a6-a760-4cd7-a7b5-796da09da492	726894e4-9648-443b-993a-36c651da1b13	00000000-0000-0000-0000-000000000001	["Revisor"]	t	2026-07-26 17:30:32.641+00	2026-08-03 18:23:22.899064+00
5015aaa2-19be-4d04-8355-5d8de07df81d	cbc1a24d-9274-4b6e-8b40-d581295bf8cd	00000000-0000-0000-0000-000000000001	["Analista"]	t	2026-07-26 17:30:32.645+00	2026-08-03 18:23:22.899064+00
36b1898c-7792-4ad7-a09d-5fecd38a5966	92b85e70-1c32-4519-9104-5fe7ec506bf7	00000000-0000-0000-0000-000000000001	["Cliente"]	t	2026-07-26 17:30:32.648+00	2026-08-03 18:23:22.899064+00
\.


--
-- Data for Name: memories; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.memories (id, organization_id, project_id, repository_id, type, title, content, source, source_version, author, data_classification, confidence, status, version, expires_at, search_text, created_at, updated_at, embedding) FROM stdin;
seed-memory-episodic	31e3c99a-d6af-4709-8a1d-e657213e5ba0	b66ea6c7-32de-4d86-800a-82384498f86d	\N	episodic	Migracion de autenticacion completada	El equipo migro la autenticacion de JWT manual a Supabase Auth en el sprint 12.	retrospective	sprint-12	a02	internal	high	captured	1	\N	migracion autenticacion JWT Supabase Auth sprint 12	2026-07-26 17:30:32.757	2026-07-26 17:30:32.757	\N
seed-memory-semantic	31e3c99a-d6af-4709-8a1d-e657213e5ba0	b66ea6c7-32de-4d86-800a-82384498f86d	\N	semantic	Estructura del monolito modular	El backend sigue un monolito modular con NestJS. Modulos: src/modules/{nombre}/.	architecture-docs	commit-a1b2c3d	a01	internal	high	captured	1	\N	monolito modular NestJS estructura	2026-07-26 17:30:32.764	2026-07-26 17:30:32.764	\N
\.


--
-- Data for Name: memory_links; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.memory_links (id, memory_id, agent_run_id, was_useful, created_at) FROM stdin;
\.


--
-- Data for Name: messages; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.messages (id, conversation_id, role, content, metadata, created_at) FROM stdin;
32019fd2-3944-4b82-9c82-27196c1b9fbb	da4f5cb4-f082-465f-8842-52e2f912b72e	user	Necesito agregar un endpoint para buscar productos por nombre y categoria en la API.	{}	2026-07-26 17:30:32.74
bcc775c4-33b1-45c2-aef3-3f9565160a98	da4f5cb4-f082-465f-8842-52e2f912b72e	assistant	Entendido. Voy a generar un requerimiento formal. Confirmas si la busqueda debe ser exacta o con coincidencia parcial (ILIKE)?	{}	2026-07-26 17:30:32.74
e9ca02a9-0cdf-4d8d-aa1f-2f888a0e8953	da4f5cb4-f082-465f-8842-52e2f912b72e	user	Coincidencia parcial, tipo ILIKE. Y que soporte paginacion.	{}	2026-07-26 17:30:32.74
4a345dad-f2dc-4027-adc2-a75ac5347fe6	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	Decime hola en español, solo una palabra	{}	2026-07-26 17:58:53.149
643f6884-11f4-4a73-a7de-bd84696e048f	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	Decime hola en español, solo una palabra	{}	2026-07-26 18:04:43.301
66bb6ce0-9da3-4dab-a228-8874fe307875	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	Decime hola en español, solo una palabra	{}	2026-07-26 18:05:03.36
08ac20a2-4c81-47ae-b0e5-0fc06c0ecf3b	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	Decime hola en español, solo una palabra	{}	2026-07-26 18:05:11.773
75ac8dd8-383d-4c45-b380-fb7525e58e1c	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	hola	{}	2026-07-26 18:05:18.929
63120b53-62cc-4ab4-a259-d88c0abd2da8	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	hola	{}	2026-07-26 18:05:19.59
6745d041-3227-4bba-b501-7430fd358a6d	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	hola	{}	2026-07-26 18:05:19.718
cd6effd8-dec3-4b07-abbd-acdee23db341	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	Decime hola en español, solo una palabra	{}	2026-07-26 18:05:31.957
f04ccf90-309f-46b3-bf0a-133c8df5ac46	134e58f0-c2c2-4c04-a7af-39e2f70bea24	assistant	Hola	{}	2026-07-26 18:05:33.994
8b4f9af6-1f61-4d57-9a55-8ce6ee372552	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	Decime hola en español, solo una palabra	{}	2026-07-26 18:14:46.796
b489fd6c-ba76-46d1-93ea-2daac8f247a1	134e58f0-c2c2-4c04-a7af-39e2f70bea24	assistant	Hola	{}	2026-07-26 18:14:48.994
1b51f409-da63-48fa-aa37-476801ebd7a1	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	Hola , como  me puedes ayudar	{}	2026-07-27 21:18:54.698
8d8f49dc-ffe3-4059-b649-b0bba34c1d9f	134e58f0-c2c2-4c04-a7af-39e2f70bea24	assistant	hola	{}	2026-07-27 21:18:57.235
b821cecb-73c0-4bfc-ae3f-0a48def5b943	134e58f0-c2c2-4c04-a7af-39e2f70bea24	user	porque solo dices hola?	{}	2026-07-27 21:19:06.508
9898e447-d0f6-4462-8fa3-19c1511776b9	134e58f0-c2c2-4c04-a7af-39e2f70bea24	assistant	Hola	{}	2026-07-27 21:19:07.912
ff87b60d-6c70-492a-befd-4c07fd27e398	1dccc9e5-6473-45a9-a54e-6d58de7ca95c	user	Hola, necesito que en la plataforma los usuarios puedan subir su foto de perfil. Que se vea en la barra superior y en la página de su perfil. También que puedan recortarla antes de subirla.	{}	2026-07-28 02:12:04.376
0a7ba5b1-07fa-4564-a0e5-3df98efb57a4	35e11f35-c2a7-4a88-848b-6b34ae40e8cd	user	Necesito un botón de exportar reportes a PDF en la sección de administración	{}	2026-07-28 02:15:27.972
c9ec7a10-5f83-4db3-a3c3-3434343fac03	6ac5c773-6bac-45cc-9b80-2d605da7f6c9	user	quiero que los usuarios puedan recuperar su contraseña	{}	2026-07-28 02:18:56.102
51b97f07-aea3-435a-84e4-65e997d30731	6ac5c773-6bac-45cc-9b80-2d605da7f6c9	user	test	{}	2026-07-28 02:19:58.929
62b15ea5-3212-45ee-a5c4-b7a07230539d	6ac5c773-6bac-45cc-9b80-2d605da7f6c9	user	Hola	{}	2026-07-28 02:21:29.405
179f66e6-724d-4c5a-8380-a088962984ef	2f89cd32-d336-4228-b585-e8fb878b0d85	user	Hola, quien eres?	{}	2026-07-28 02:22:04.633
ee402a52-15f5-4656-a8c7-b38a01e86fe0	2f89cd32-d336-4228-b585-e8fb878b0d85	user	Hola, necesito que en la plataforma los usuarios puedan subir su foto de perfil y recortarla	{}	2026-07-28 02:24:10.066
97e37b69-feea-463a-9f90-eda897598f29	2f89cd32-d336-4228-b585-e8fb878b0d85	assistant	# FASE: Análisis de requerimientos\n## REQUERIMIENTOS CUBIERTOS\n- Subida de foto de perfil por usuarios\n- Recorte/crop de imagen antes de guardar\n- Almacenamiento en MinIO (S3 compatible)\n- Integración con perfil de usuario existente\n\n## DECISIONES TOMADAS\n1. **Frontend**: Componente de upload + cropper (react-image-crop o similar)\n2. **Backend**: Endpoint para subir avatar a MinIO, actualizar campo `avatarUrl` en User\n3. **Validaciones**: Tipo MIME (image/*), tamaño máx (ej. 5MB), dimensiones\n4. **Seguridad**: Sanitización nombre archivo, presigned URLs para subida directa a MinIO\n\n## ARCHIVOS A MODIFICAR (estimado)\n### Backend (NestJS)\n- `apps/backend/src/modules/users/users.controller.ts` - endpoint upload avatar\n- `apps/backend/src/modules/users/users.service.ts` - lógica negocio + MinIO\n- `apps/backend/src/modules/users/dto/upload-avatar.dto.ts` - validación\n- `apps/backend/src/common/storage/minio.service.ts` - helper MinIO (si no existe)\n\n### Frontend (Next.js)\n- `apps/frontend/src/components/ui/avatar-upload.tsx` - componente reutilizable\n- `apps/frontend/src/app/(dashboard)/settings/profile/page.tsx` - integración en settings\n- `apps/frontend/src/lib/api/users.ts` - llamada API\n\n## PRUEBAS PLANIFICADAS\n- Unit: validación DTO, service MinIO\n- E2E: flujo completo upload → crop → save → display\n- Lint + typecheck + build\n\n## RIESGOS\n- CORS en MinIO para presigned URLs\n- Limpieza de avatares antiguos (orphan files)\n- Permisos: solo el propio usuario puede cambiar su avatar\n\n## BLOQUEOS\n- Necesito confirmar: ¿existe ya `MinioService` en backend? ¿Campo `avatarUrl` en modelo User (Prisma)?\n\n---\n\n**¿Confirmas que proceda con la implementación?** Si sí, crearé rama `feat/user-avatar-upload` y empezaré por el backend.	{}	2026-07-28 02:24:14.51
2e794168-9de9-411b-85b7-1b5a861e4d9c	2f89cd32-d336-4228-b585-e8fb878b0d85	user	Hola, necesito que los usuarios puedan subir foto de perfil	{}	2026-07-28 02:24:24.436
9f6f05b9-fc17-4827-b1fa-f9d1bba8434b	2f89cd32-d336-4228-b585-e8fb878b0d85	assistant	Ya te respondí con el plan de implementación completo. ¿Quieres que proceda?\n\n**Resumen rápido:**\n- **Backend**: Endpoint `POST /users/me/avatar` → sube a MinIO → actualiza `avatarUrl` en User\n- **Frontend**: Componente `AvatarUpload` con cropper (react-image-crop) en página de perfil\n- **Seguridad**: Presigned URLs, validación MIME/tamaño, solo propio usuario\n\n**Necesito confirmar:**\n1. ¿Existe ya `MinioService` en `apps/backend/src/common/storage/`?\n2. ¿El modelo `User` en Prisma tiene campo `avatarUrl`?\n\nSi me das el visto bueno, creo la rama `feat/user-avatar-upload` y empiezo.	{}	2026-07-28 02:24:27.601
a91f7958-7033-40b0-90ed-54dbc1d36105	2f89cd32-d336-4228-b585-e8fb878b0d85	user	Sí, procede. Dame el requerimiento formal con criterios de aceptación.	{}	2026-07-28 02:24:39.316
25ca4fe8-6744-4357-afed-bb84b29ce027	2f89cd32-d336-4228-b585-e8fb878b0d85	assistant	Te respondí con el plan completo. ¿Procedo con la implementación?\n\n**Necesito que me confirmes:**\n1. ¿Existe `MinioService` en `apps/backend/src/common/storage/`?\n2. ¿El modelo `User` (Prisma) tiene campo `avatarUrl`?\n\nSi sí a ambos, creo la rama `feat/user-avatar-upload` y empiezo ahora.	{}	2026-07-28 02:25:12.447
78e9559a-7bca-4f06-b0b9-fbfdf1d56bfe	9d15984e-83af-49e4-ad35-952b28aeaabd	user	Los usuarios deberian recibir notificaciones en tiempo real cuando se les asigna una tarea o cuando su requerimiento cambia de estado. Que sea con un sistema de campanita estilo red social.	{}	2026-07-28 02:39:17.968
c6fff1a5-f9e6-4fb1-9f6c-5aea25e4e96e	9d15984e-83af-49e4-ad35-952b28aeaabd	assistant	**FASE: Análisis de requerimientos**\n\n**REQUERIMIENTOS CUBIERTOS:**\n- Notificaciones en tiempo real (WebSocket) para asignación de tareas y cambio de estado de requerimientos\n- Campanilla (bell) en header con contador de no leídas\n- Dropdown con lista de notificaciones (leer/marcar leída)\n- Persistencia en BD para historial\n\n**DECISIONES TOMADAS:**\n- **Backend:** Nuevo módulo `notifications` con Gateway Socket.io, servicio, Prisma model, eventos en `tasks` y `requirements`\n- **Frontend:** Componente `NotificationBell` en layout global, hook `useNotifications` para conexión WS, toast opcional\n- **Seguridad:** WebSocket autenticado con JWT, usuario solo ve sus notificaciones, rate limit 30 msg/min\n\n**ARCHIVOS A MODIFICAR:**\n- `backend/src/notifications/` (nuevo módulo completo)\n- `backend/prisma/schema.prisma` (model Notification)\n- `backend/src/tasks/tasks.service.ts` (emit event on assign)\n- `backend/src/requirements/requirements.service.ts` (emit event on status change)\n- `frontend/src/components/ui/NotificationBell.tsx` (nuevo)\n- `frontend/src/hooks/useNotifications.ts` (nuevo)\n- `frontend/src/app/(dashboard)/layout.tsx` (integrar campanilla)\n- `frontend/src/lib/socket.ts` (nuevo cliente Socket.io)\n\n**CRITERIOS DE ACEPTACIÓN:**\n1. Usuario recibe notificación < 500ms tras asignación de tarea\n2. Usuario recibe notificación < 500ms tras cambio de estado de requerimiento\n3. Campanilla muestra contador rojo con nº no leídas\n4. Click en campanilla abre dropdown con últimas 20 notificaciones\n5. Click en notificación marca como leída y navega a entidad relacionada\n6. Persistencia: notificaciones sobreviven a refresh/login\n\n**RIESGOS:**\n- Escalabilidad WebSocket: si hay >10k usuarios concurrentes, necesitar Redis adapter\n- Doble notificación (WS + toast) puede ser ruidoso → configurable por usuario\n- Orden de eventos en reconexión: implementar `lastSeenAt` sync\n\n**BLOQUEOS:**\n- ¿Ya tenés Socket.io instalado en backend? (`npm i @nestjs/websockets @nestjs/platform-socket.io socket.io`)\n- ¿El frontend usa `next-auth` o JWT custom para obtener token en cliente?\n- ¿Querés toasts nativos (sonner) además del dropdown?\n\n**SIGUIENTE PASO:**\nConfirmar bloqueos y arrancar con:\n1. Prisma model + migración\n2. Backend module + gateway + eventos en services existentes\n3. Frontend socket client + hook + campanilla	{}	2026-07-28 02:39:47.102
d6047748-af03-4ddf-bac3-8de0346dd616	9d15984e-83af-49e4-ad35-952b28aeaabd	user	Puedes hacer una modificación?	{}	2026-07-28 02:42:29.725
9aba40c3-7cd0-46fa-86c8-387dab60e172	9d15984e-83af-49e4-ad35-952b28aeaabd	assistant	Sí, claro. ¿Qué querés cambiar?	{}	2026-07-28 02:42:31.025
30c6d5d3-489a-4d1a-8b7f-46b756998ae5	9d15984e-83af-49e4-ad35-952b28aeaabd	user	Solo agregale que quiero colores vivos	{}	2026-07-28 02:42:49.531
07e9cdb8-0b3c-454e-baf3-c791e4643d0b	9d15984e-83af-49e4-ad35-952b28aeaabd	assistant	**FASE: Análisis de requerimientos** (actualizado)\n\n**REQUERIMIENTOS CUBIERTOS:**\n- Notificaciones en tiempo real (WebSocket) para asignación de tareas y cambio de estado de requerimientos\n- Campanilla (bell) en header con contador de no leídas\n- Dropdown con lista de notificaciones (leer/marcar leída)\n- Persistencia en BD para historial\n- **UI con colores vivos / "vibrant" en campanilla, badge y dropdown**\n\n**DECISIONES TOMADAS:**\n- **Backend:** Sin cambios (mismo módulo `notifications`, gateway, eventos)\n- **Frontend:** `NotificationBell` con paleta vibrante (badge rojo/neón, hover states saturados, iconos con gradiente), modo dark/light compatible\n- **Seguridad:** Igual (JWT en WS, ownership, rate limit)\n\n**ARCHIVOS A MODIFICAR:** *(igual + estilos)*\n- `backend/src/notifications/` (nuevo módulo)\n- `backend/prisma/schema.prisma`\n- `backend/src/tasks/tasks.service.ts`\n- `backend/src/requirements/requirements.service.ts`\n- `frontend/src/components/ui/NotificationBell.tsx` (nuevo)\n- `frontend/src/hooks/useNotifications.ts` (nuevo)\n- `frontend/src/app/(dashboard)/layout.tsx`\n- `frontend/src/lib/socket.ts` (nuevo)\n- `frontend/src/styles/globals.css` o tailwind config (tokens de color vibrante)\n\n**CRITERIOS DE ACEPTACIÓN:** *(+1 visual)*\n1. Usuario recibe notificación < 500ms tras asignación de tarea\n2. Usuario recibe notificación < 500ms tras cambio de estado de requerimiento\n3. Campanilla muestra contador rojo **vibrante (ej. `red-500` / `rose-400` dark)** con nº no leídas\n4. Click en campanilla abre dropdown con últimas 20 notificaciones\n5. Click en notificación marca como leída y navega a entidad relacionada\n6. Persistencia: notificaciones sobreviven a refresh/login\n7. **Badge, icono y hover usan colores saturados (no grises); visible en light/dark**\n\n**RIESGOS:** *(igual + accesibilidad)*\n- Escalabilidad WebSocket\n- Doble notificación configurable\n- **Contraste AA en modo light/dark con colores neón → testear con `tailwindcss-contrast` o manual**\n\n**BLOQUEOS:** *(igual)*\n- ¿Socket.io instalado en backend?\n- ¿Auth en frontend (next-auth / JWT custom)?\n- ¿Toasts extra (sonner) además del dropdown?\n\n**SIGUIENTE PASO:**\nConfirmar bloqueos y arrancar. Para los colores vivos: definí 2 tokens (ej. `brand-neon`, `brand-neon-dark`) en `tailwind.config.ts` y úsalos en `NotificationBell`.	{}	2026-07-28 02:42:59.7
fd730369-041f-4f74-a8c8-5708e98773f0	2f89cd32-d336-4228-b585-e8fb878b0d85	user	[Archivo: test-upload.txt]	{"size": 13, "filename": "chat-2f89cd32-d336-4228-b585-e8fb878b0d85-1785207933478-qgtgob.txt", "mimeType": "text/plain", "uploadedAt": "2026-07-28T03:05:33.478Z", "uploadedBy": "a01", "originalName": "test-upload.txt"}	2026-07-28 03:05:33.479
b08f7ad7-316a-4992-812b-7c4ec0ad4dcb	2f89cd32-d336-4228-b585-e8fb878b0d85	user	[Archivo: test.txt]	{"size": 18, "filename": "1785209393851-45f2d2548ba11876.txt", "mimeType": "text/plain", "uploadedAt": "2026-07-28T03:29:53.852Z", "uploadedBy": "a01", "originalName": "test.txt"}	2026-07-28 03:29:53.854
e0d36323-d146-4a47-8e31-75d14f9271bc	07a9c423-9581-4379-8228-91d900cbbeb0	user	Necesito un sistema de gestión de incidentes para la plataforma. Los usuarios deben poder reportar bugs, errores o problemas desde la interfaz. Cada incidente debe tener: título, descripción, severidad (baja/media/alta/crítica), estado (abierto/en progreso/resuelto/cerrado), y poder asignarse a un desarrollador. También quiero un dashboard con gráficos de incidentes por severidad y estado.	{}	2026-07-28 04:32:05.579
ac9bd4ec-8d90-42ff-b03b-62529ea4055b	07a9c423-9581-4379-8228-91d900cbbeb0	assistant	**FASE: Análisis de requerimientos**\n\n**REQUERIMIENTOS CUBIERTOS:**\n- CRUD de incidentes (crear, listar, actualizar, eliminar)\n- Campos: título, descripción, severidad (4 niveles), estado (4 estados), asignado a desarrollador\n- Dashboard con gráficos: incidentes por severidad y por estado\n- Reportes desde la interfaz de usuario\n\n**DECISIONES TOMADAS:**\n- **Backend**: Nuevo módulo `incidents` en NestJS con controller, service, DTOs, entities. Endpoints REST: `POST /incidents`, `GET /incidents`, `GET /incidents/:id`, `PATCH /incidents/:id`, `DELETE /incidents/:id`, `GET /incidents/stats` (para dashboard). Prisma model `Incident` con relaciones a `User` (reporter, assignee).\n- **Frontend**: Página `/incidents` (lista con filtros), `/incidents/new` (formulario), `/incidents/:id` (detalle/edición), `/dashboard/incidents` (gráficos). Componentes reutilizables: `IncidentForm`, `IncidentCard`, `IncidentTable`, `SeverityChart`, `StatusChart`. Librería de gráficos: **Recharts** (ya en stack React).\n- **Seguridad**: Solo usuarios autenticados crean incidentes. Asignación y cambio de estado: roles `ADMIN`, `PROJECT_MANAGER`, `DEVELOPER` (propios). Validación Zod en DTOs.\n\n**ARCHIVOS A MODIFICAR:**\n- `prisma/schema.prisma` — modelo `Incident`\n- `src/modules/incidents/` — módulo completo NestJS (controller, service, DTOs, entity, module)\n- `src/auth/guards/roles.guard.ts` — extender para nuevos permisos\n- `apps/web/app/(dashboard)/incidents/` — páginas Next.js (list, new, [id])\n- `apps/web/app/(dashboard)/dashboard/incidents/page.tsx` — dashboard con gráficos\n- `apps/web/components/incidents/` — componentes UI\n- `apps/web/lib/validations/incident.ts` — esquemas Zod compartidos\n\n**CRITERIOS DE ACEPTACIÓN:**\n1. Usuario autenticado crea incidente con todos los campos obligatorios → `201 Created`\n2. Lista paginada con filtros por severidad, estado, asignado, reporter\n3. Solo roles autorizados pueden asignar/cambiar estado\n4. Dashboard muestra 2 gráficos (barras/pie) con datos reales y se actualiza al crear/editar\n5. Tests unitarios service (>80%) + tests e2e endpoints principales\n\n**RIESGOS:**\n- Crecimiento de datos: necesitar paginación e índices en Prisma (severity, status, assigneeId)\n- Permisos ambiguos: definir matriz de roles/acciones antes de implementar guards\n- Gráficos vacíos: manejar estado vacío en dashboard\n\n**BLOQUEOS:**\n1. ¿Qué roles existen actualmente en el sistema? (para mapear permisos)\n2. ¿Los incidentes pertenecen a un **proyecto** o son globales? (afecta schema y filtros)\n3. ¿Notificaciones (email/push) al asignar o cambiar estado? (scope v1 vs v2)\n4. ¿Adjuntos (capturas, logs) en incidentes? (requiere MinIO + campo `attachments`)\n\n**SIGUIENTE PASO:**\nConfirmar los 4 bloqueos arriba. Con respuestas, genero el plan de implementación detallado y empiezo por Prisma schema + módulo NestJS.	{}	2026-07-28 04:32:18.917
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.notifications (id, organization_id, user_id, type, title, body, "resourceType", "resourceId", read, created_at) FROM stdin;
e7366ef5-39bf-4d5f-9ca9-cc23bb2e0898	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	1775ebef-647e-46f7-a066-d1fd465e382f	f	2026-07-28 03:31:58.836
0c6d42a2-2b74-42db-99d1-5854f3f69d1c	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	1775ebef-647e-46f7-a066-d1fd465e382f	f	2026-07-28 03:32:10.136
c6450696-1121-4338-9f5e-366013145d35	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	Could not get base branch SHA: Not Found - https://docs.github.com/rest/git/refs#get-a-reference	task	1775ebef-647e-46f7-a066-d1fd465e382f	f	2026-07-28 03:32:10.731
497a93fc-0974-49f7-9a19-ecc510676afa	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	830efb5b-fd06-42de-b1ca-7601865cbaeb	f	2026-07-28 04:44:01.757
d8290e10-0189-4ceb-ac39-7c113d9b8a3e	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	95b6a0a5-aacc-4b50-8fc9-c14bd995eebb	f	2026-07-28 04:45:37.51
9794d70e-8633-4bf7-ab97-b4d316fee26c	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	a5d45a77-840c-453f-88cf-925b88e7e9c3	f	2026-07-28 04:45:43.217
e6c660cf-2936-4ec6-89de-a0f1ba5a2eed	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	830efb5b-fd06-42de-b1ca-7601865cbaeb	f	2026-07-28 04:46:32.41
23cef68d-eca2-4fff-8c6a-a344add1caae	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	Could not get base branch SHA: `INVERING-DEV` forbids access via a personal access token (classic). Please use a GitHub App, OAuth App, or a personal access token with fine-grained permissions. - https://docs.github.com/rest/git/refs#get-a-reference	task	830efb5b-fd06-42de-b1ca-7601865cbaeb	f	2026-07-28 04:46:32.864
b32de756-e98f-447d-997c-7387996191eb	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	adf91c1f-b33c-4fc5-8661-a35c5afa3721	f	2026-07-28 04:53:30.199
bc547781-fe9e-495a-a384-e8c39e38815c	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	adf91c1f-b33c-4fc5-8661-a35c5afa3721	f	2026-07-28 04:53:30.242
e21be18c-5ccd-476e-a450-b41246edacb6	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	Could not create branch agent/adf91c1f-b33c-4fc5-8661-a35c5afa3721-1785214410269: Resource not accessible by personal access token - https://docs.github.com/rest/git/refs#create-a-reference	task	adf91c1f-b33c-4fc5-8661-a35c5afa3721	f	2026-07-28 04:53:30.857
3d8e9bbd-1e1a-4021-9274-fc7baf2eb3ce	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	d77d9731-f06b-4e70-8025-40a60e2e2c15	f	2026-07-28 04:55:28.595
029837e3-f035-46c1-a3ab-8ba30dc4d6fa	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	d77d9731-f06b-4e70-8025-40a60e2e2c15	f	2026-07-28 04:55:28.632
d93de2d3-ee78-40c9-b5a1-5c204babe011	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"error":"(HTTP code 403) unexpected - <html><body><h1>403 Forbidden</h1>\\nRequest forbidden by administrative rules.\\n</body></html>\\n\\n ","taskId":"d77d9731-f06b-4e70-8025-40a60e2e2c15","runId":"0f4e043f-4c85-4d46-b1e3-610896c8940c"}	task	d77d9731-f06b-4e70-8025-40a60e2e2c15	f	2026-07-28 04:55:30.86
23a81abc-1efd-49b0-81cd-c5a13d3f1514	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	890360bb-83bb-4934-a54f-779cf36731cb	f	2026-07-28 04:56:34.327
0275601a-49fd-4590-bfe5-d9c75c1908fa	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	890360bb-83bb-4934-a54f-779cf36731cb	f	2026-07-28 04:56:34.365
35a58bfd-2628-4eb0-a87d-7618c97df26c	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"error":"OpenCode install failed: npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm notice\\nnpm notice New major version of npm available! 10.8.2 -> 12.0.1\\nnpm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.1\\nnpm notice To update run: npm install -g npm@12.0.1\\nnpm notice\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n","taskId":"890360bb-83bb-4934-a54f-779cf36731cb","runId":"c780f0bc-a10c-4648-bfcc-d8f7768a03f2","installOutput":"","installError":"npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm notice\\nnpm notice New major version of npm available! 10.8.2 -> 12.0.1\\nnpm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.1\\nnpm notice To update run: npm install -g npm@12.0.1\\nnpm notice\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n"}	task	890360bb-83bb-4934-a54f-779cf36731cb	f	2026-07-28 04:56:37.961
0b77c99d-09a4-4c21-95c6-7837e8f41753	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	8eb990e7-3e8e-4750-be73-9c9bcd381ada	f	2026-07-28 05:02:32.895
ff64a2b2-15c2-4332-9d50-19b586b181b1	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	8eb990e7-3e8e-4750-be73-9c9bcd381ada	f	2026-07-28 05:02:32.927
79037eaf-6d96-44d9-8d15-35c8589cd313	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"error":"OpenCode install failed: npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm notice\\nnpm notice New major version of npm available! 10.8.2 -> 12.0.1\\nnpm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.1\\nnpm notice To update run: npm install -g npm@12.0.1\\nnpm notice\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n","taskId":"8eb990e7-3e8e-4750-be73-9c9bcd381ada","runId":"5a33043e-c5b0-481d-bb43-0cc8dcd970d8","installOutput":"","installError":"npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm notice\\nnpm notice New major version of npm available! 10.8.2 -> 12.0.1\\nnpm notice Changelog: https://github.com/npm/cli/releases/tag/v12.0.1\\nnpm notice To update run: npm install -g npm@12.0.1\\nnpm notice\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n"}	task	8eb990e7-3e8e-4750-be73-9c9bcd381ada	f	2026-07-28 05:02:37.418
318513c9-bd87-408b-92fb-c46ed94a3767	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	8f92cca1-f03c-41f2-aea8-832c1b29c490	f	2026-07-28 05:03:24.123
30e70704-5cf7-4bdf-a03d-ef23ce5e04f9	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	8f92cca1-f03c-41f2-aea8-832c1b29c490	f	2026-07-28 05:03:24.158
916c871c-c278-449c-8da0-f0744a76bfc5	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"taskId":"864cbe3d-0eac-445c-9bcb-88917f31cd7d","runId":"f250bd09-951e-4547-b402-b8747b3f76fb","status":"failed","exitCode":127,"rawOutput":"OCI runtime exec failed: exec failed: unable to start container process: exec: \\"opencode\\": executable file not found in $PATH\\r\\n","stdout":"OCI runtime exec failed: exec failed: unable to start container process: exec: \\"opencode\\": executable file not found in $PATH\\r\\n","stderr":"","executionTimeMs":61,"wasTimedOut":false}	task	864cbe3d-0eac-445c-9bcb-88917f31cd7d	f	2026-07-28 05:06:10.788
98e33316-ac09-461b-bf6c-98a768336ef0	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	Agent execution failed: OpenCode execution failed: 500 {"ok":false,"error":"OpenCode install failed: npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n","taskId":"8f92cca1-f03c-41f2-aea8-832c1b29c490","runId":"481c1a0b-596c-46ff-bd63-15f9f2afd5ec","installOutput":"","installError":"npm error code E404\\nnpm error 404 Not Found - GET https://registry.npmjs.org/@opencode%2fcli - Not found\\nnpm error 404\\nnpm error 404  '@opencode/cli@latest' is not in this registry.\\nnpm error 404\\nnpm error 404 Note that you can also install from a\\nnpm error 404 tarball, folder, http url, or git url.\\nnpm error Log files were not written due to an error writing to the directory: /home/node/.npm/_logs\\nnpm error You can rerun the command with `--loglevel=verbose` to see the logs in your terminal\\n"}	task	8f92cca1-f03c-41f2-aea8-832c1b29c490	f	2026-07-28 05:03:27.236
b4d7ad72-1a03-43d6-b284-94f88e24cd9c	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	864cbe3d-0eac-445c-9bcb-88917f31cd7d	f	2026-07-28 05:06:08.726
87533771-2780-4153-88ec-10878c755453	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	864cbe3d-0eac-445c-9bcb-88917f31cd7d	f	2026-07-28 05:06:08.763
8b21e8b8-92ed-4b1b-bf45-224d317ad152	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	a9e0a791-0c78-44f5-90f8-ab6d60b2b093	f	2026-07-28 05:09:33.142
b39c93e9-4897-4c90-8952-f1ccac6249d3	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	a9e0a791-0c78-44f5-90f8-ab6d60b2b093	f	2026-07-28 05:09:33.175
f1c24633-3adb-4ea3-90b3-05f81d7ea08f	00000000-0000-0000-0000-000000000001	a01	task.failed	Tarea falló	PR creation failed: Validation Failed: {"resource":"PullRequest","field":"base","code":"invalid"} - https://docs.github.com/rest/pulls/pulls#create-a-pull-request	task	a9e0a791-0c78-44f5-90f8-ab6d60b2b093	f	2026-07-28 05:09:39.933
097dfd1f-50e3-42af-a312-f98211db9088	00000000-0000-0000-0000-000000000001	726894e4-9648-443b-993a-36c651da1b13	task.pending_approval	Nueva tarea pendiente de aprobación	admin@inverai.local creó una tarea en b66ea6c7-32de-4d86-800a-82384498f86d	task	d7ba1254-0419-43a6-8ed1-b05ef8ef8ad5	f	2026-07-28 05:12:53.832
46076040-0f34-4dd2-9928-bce6befff3f9	00000000-0000-0000-0000-000000000001	a01	task.approved	Tarea aprobada	Tu tarea fue aprobada y está en ejecución	task	d7ba1254-0419-43a6-8ed1-b05ef8ef8ad5	f	2026-07-28 05:12:53.889
9d0c12e2-4f92-41f0-9b64-1a332f2a6396	00000000-0000-0000-0000-000000000001	a01	task.completed	Tarea completada	PR listo: https://github.com/Francisco-Chacon/AOK/pull/1	task	d7ba1254-0419-43a6-8ed1-b05ef8ef8ad5	f	2026-07-28 05:13:01.601
\.


--
-- Data for Name: organizations; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.organizations (id, name, slug, plan, settings, created_at, updated_at) FROM stdin;
00000000-0000-0000-0000-000000000001	InverAI	inverai	free	{}	2026-07-24 18:37:26.872	2026-07-24 18:37:26.872
31e3c99a-d6af-4709-8a1d-e657213e5ba0	Inversiones de Ingenieria S.A. de C.V.	inversiones-de-ingenieria	free	{"locale": "es-AR", "timezone": "America/Argentina/Buenos_Aires"}	2026-07-26 17:30:32.618	2026-07-26 17:30:32.618
4a7892c4-3756-4f6a-81e8-93a753c6273a	Otra Empresa S.A.	otra-empresa	free	{}	2026-07-26 17:30:32.629	2026-07-26 17:30:32.629
\.


--
-- Data for Name: projects; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.projects (id, organization_id, name, slug, description, status, config, created_at, updated_at) FROM stdin;
6a889338-ddc6-44ab-a71a-37f122d6ab10	4a7892c4-3756-4f6a-81e8-93a753c6273a	Proyecto B	proyecto-b	Proyecto en otra empresa	active	{}	2026-07-26 17:30:32.664	2026-07-26 17:30:32.664
b66ea6c7-32de-4d86-800a-82384498f86d	00000000-0000-0000-0000-000000000001	Piloto	piloto	Proyecto piloto de la plataforma InverAI	active	{}	2026-07-26 17:30:32.653	2026-07-26 17:30:32.653
d1795cfc-5e84-4e0b-a195-037e94406c6f	00000000-0000-0000-0000-000000000001	Web Corporativa	web-corp	Sitio web corporativo	active	{}	2026-07-26 17:30:32.66	2026-07-26 17:30:32.66
\.


--
-- Data for Name: provider_blocks; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.provider_blocks (id, organization_id, user_id, provider, blocked_by, reason, created_at) FROM stdin;
\.


--
-- Data for Name: providers; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.providers (id, organization_id, name, base_url, api_key_encrypted, config, status, locked, created_at, updated_at) FROM stdin;
seed-openrouter	00000000-0000-0000-0000-000000000001	OpenRouter	https://openrouter.ai/api/v1	\N	{"apiKeyEnv": "OPENROUTER_API_KEY"}	active	f	2026-07-26 17:30:32.692	2026-07-26 17:30:32.692
\.


--
-- Data for Name: pull_requests; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.pull_requests (id, task_id, repository_id, github_pr_number, title, body, branch, base_branch, files, checks_status, status, url, created_at, updated_at) FROM stdin;
bcb2a660-1d3e-4605-b084-f95ae6c63510	d7ba1254-0419-43a6-8ed1-b05ef8ef8ad5	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	1	[InverAI] Task executed successfully (stub mode)	> 🤖 **Generated by InverAI Agent** — requires human review.\n\n## 📋 Requerimiento\n\n**Ref**: Francisco\\-Chacon\n\nTask executed successfully (stub mode)\n\n## 🎯 Plan de implementación\n\nAutomated execution via opencode\n\n## 📁 Archivos modificados\n\n| Archivo | Acción | +Líneas | -Líneas |\n|---------|--------|---------|---------|\n| `README\\.md` | create | 0 | 0 |\n\n## 🧪 Resultados de pruebas\n\n_No test results provided._\n\n\n\n## 🔍 Pasos de validación\n\n1. Review changed files for correctness\n2. Run tests locally if applicable\n3. Verify no sensitive information is exposed\n\n## 🤖 Detalles del agente\n\n- **Modelo**: `gpt\\-4o`\n\n## 📎 Evidencia\n\n\n\n\n---\n\n> ⚠️ **Este PR fue generado automáticamente.** No hacer merge sin revisión humana.\n> Todas las decisiones, archivos modificados y resultados de pruebas deben ser verificados.	agent/d7ba1254-0419-43a6-8ed1-b05ef8ef8ad5-1785215573905	feat/pr-test	["README.md"]	\N	open	https://github.com/Francisco-Chacon/AOK/pull/1	2026-07-28 05:13:01.572	2026-07-28 05:13:01.572
\.


--
-- Data for Name: repositories; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.repositories (id, organization_id, project_id, github_id, full_name, url, default_branch, is_authorized, platform, created_at, updated_at) FROM stdin;
69cd0319-769a-4dba-a35a-85e8158b0b67	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	1001	inverai/piloto-api	https://github.com/inverai/piloto-api	main	t	github	2026-07-26 17:30:32.669	2026-07-26 17:30:32.669
32c726e4-c199-4471-bab5-8458037c0e12	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	1002	inverai/piloto-web	https://github.com/inverai/piloto-web	main	t	github	2026-07-26 17:30:32.677	2026-07-26 17:30:32.677
cb03f44a-609a-4262-8d3b-34e47f8f5a73	00000000-0000-0000-0000-000000000001	d1795cfc-5e84-4e0b-a195-037e94406c6f	1003	inverai/web-corp	https://github.com/inverai/web-corp	main	t	github	2026-07-26 17:30:32.681	2026-07-26 17:30:32.681
a682bbb0-9a1e-4633-a87b-d7afb5e11f43	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	0	INVERING-DEV/ProjectManager	https://github.com/INVERING-DEV/ProjectManager	main	t	github	2026-07-28 03:38:36.787	2026-07-28 03:38:36.787
f47a8aeb-ebfe-48a9-b877-7600c47a05c2	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	1103685824	Francisco-Chacon/AOK	https://github.com/Francisco-Chacon/AOK	main	t	github	2026-07-28 04:53:29.852	2026-07-28 04:53:29.852
\.


--
-- Data for Name: requirements; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.requirements (id, organization_id, project_id, conversation_id, title, description, scope, acceptance_criteria, priority, impact, status, version, linked_issue, linked_issue_url, created_by, approved_by, approved_at, created_at, updated_at) FROM stdin;
c025944f-53b9-4d2d-9ebd-42875939d589	31e3c99a-d6af-4709-8a1d-e657213e5ba0	b66ea6c7-32de-4d86-800a-82384498f86d	da4f5cb4-f082-465f-8842-52e2f912b72e	Endpoint de busqueda de productos con filtros y paginacion	Se requiere endpoint REST GET /api/products/search con parametros: q (busqueda parcial ILIKE), category (filtro exacto), page, limit.	\N	["GET /api/products/search?q=laptop&category=electronics devuelve productos filtrados", "Busqueda sin resultados devuelve array vacio con paginacion", "Paginacion: page y limit con valores por defecto (1, 20)", "Maximo 100 resultados por pagina", "Respuesta incluye total, page, limit, totalPages"]	medium	\N	draft	1	\N	\N	cbc1a24d-9274-4b6e-8b40-d581295bf8cd	\N	\N	2026-07-26 17:30:32.745	2026-07-26 17:30:32.745
8dfe1708-55c3-49d1-8e0c-823998787ce7	00000000-0000-0000-0000-000000000001	\N	2f89cd32-d336-4228-b585-e8fb878b0d85	Subida y recorte de foto de perfil de usuario	Permitir que los usuarios suban su foto de perfil, la recorten antes de guardar, y se muestre en la barra superior y página de perfil. Backend: endpoint POST /users/me/avatar que suba a MinIO y actualice avatarUrl en User. Frontend: componente AvatarUpload con cropper (react-image-crop). Seguridad: presigned URLs, validación MIME/tamaño, solo propio usuario.	\N	["El usuario puede subir una imagen de perfil desde la página de ajustes", "El usuario puede recortar la imagen antes de guardarla", "La imagen se almacena en MinIO con presigned URL", "La foto se muestra en la barra superior y en la página de perfil", "Solo el propio usuario puede cambiar su avatar", "Se validan tipo MIME (image/*) y tamaño máximo (5MB)"]	medium	\N	draft	1	\N	\N	a01	\N	\N	2026-07-28 02:29:55.189	2026-07-28 02:29:55.189
a4e73c2e-0f2f-4ab2-9a28-f0e8e744a008	00000000-0000-0000-0000-000000000001	\N	2f89cd32-d336-4228-b585-e8fb878b0d85	Test AI	Te respondí con el plan completo. ¿Procedo con la implementación?\n\n**Necesito que me confirmes:**\n1. ¿Existe `MinioService` en `apps/backend/src/common/storage/`?\n2. ¿El modelo `User` (Prisma) tiene campo `avatarUrl`?\n\nSi sí a ambos, creo la rama `feat/user-avatar-upload` y empiezo ahora.	\N	["El usuario puede subir foto de perfil", "Recortar imagen antes de guardar", "Almacenar en MinIO", "Mostrar en barra superior"]	medium	\N	draft	1	\N	\N	a01	\N	\N	2026-07-28 02:35:52.054	2026-07-28 02:35:52.054
d712cec3-e1df-4fc0-87c3-1033e283cb3d	00000000-0000-0000-0000-000000000001	\N	9d15984e-83af-49e4-ad35-952b28aeaabd	Análisis de requerimientos**	**FASE: Análisis de requerimientos**\n\n**REQUERIMIENTOS CUBIERTOS:**\n- Notificaciones en tiempo real (WebSocket) para asignación de tareas y cambio de estado de requerimientos\n- Campanilla (bell) en header con contador de no leídas\n- Dropdown con lista de notificaciones (leer/marcar leída)\n- Persistencia en BD para historial\n\n**DECISIONES TOMADAS:**\n- **Backend:** Nuevo módulo `notifications` con Gateway Socket.io, servicio, Prisma model, eventos en `tasks` y `requirements`\n- **Frontend:** Componente `NotificationBell` en layout global, hook `useNotifications` para conexión WS, toast opcional\n- **Seguridad:** WebSocket autenticado con JWT, usuario solo ve sus notificaciones, rate limit 30 msg/min\n\n**ARCHIVOS A MODIFICAR:**\n- `backend/src/notifications/` (nuevo módulo completo)\n- `backend/prisma/schema.prisma` (model Notification)\n- `backend/src/tasks/tasks.service.ts` (emit event on assign)\n- `backend/src/requirements/requirements.service.ts` (emit event on status change)\n- `frontend/sr	\N	["Recibir notificación en tiempo real al asignar tarea", "Recibir notificación al cambiar estado de requerimiento", "Campanita con contador de no leídas", "Dropdown con últimas 20 notificaciones", "Click marca como leída y navega a la entidad"]	medium	\N	draft	1	\N	\N	a01	\N	\N	2026-07-28 02:41:36.87	2026-07-28 02:41:36.87
0974bf46-882a-4ea6-a7f3-69807700aac8	00000000-0000-0000-0000-000000000001	\N	9d15984e-83af-49e4-ad35-952b28aeaabd	Análisis de requerimientos** (actualizado)	**FASE: Análisis de requerimientos** (actualizado)\n\n**REQUERIMIENTOS CUBIERTOS:**\n- Notificaciones en tiempo real (WebSocket) para asignación de tareas y cambio de estado de requerimientos\n- Campanilla (bell) en header con contador de no leídas\n- Dropdown con lista de notificaciones (leer/marcar leída)\n- Persistencia en BD para historial\n- **UI con colores vivos / "vibrant" en campanilla, badge y dropdown**\n\n**DECISIONES TOMADAS:**\n- **Backend:** Sin cambios (mismo módulo `notifications`, gateway, eventos)\n- **Frontend:** `NotificationBell` con paleta vibrante (badge rojo/neón, hover states saturados, iconos con gradiente), modo dark/light compatible\n- **Seguridad:** Igual (JWT en WS, ownership, rate limit)\n\n**ARCHIVOS A MODIFICAR:** *(igual + estilos)*\n- `backend/src/notifications/` (nuevo módulo)\n- `backend/prisma/schema.prisma`\n- `backend/src/tasks/tasks.service.ts`\n- `backend/src/requirements/requirements.service.ts`\n- `frontend/src/components/ui/NotificationBell.tsx` (nuevo)\n- `fr	\N	[]	medium	\N	draft	1	\N	\N	a01	\N	\N	2026-07-28 02:44:01.714	2026-07-28 02:44:01.714
7d02d7b2-729f-409e-8ea1-6c6ec1106fe4	00000000-0000-0000-0000-000000000001	\N	07a9c423-9581-4379-8228-91d900cbbeb0	Sistema de gestión de incidentes	CRUD de incidentes con campos: título, descripción, severidad (baja/media/alta/crítica), estado (abierto/en progreso/resuelto/cerrado), asignado a desarrollador. Backend: módulo incidents en NestJS. Frontend: páginas de lista, creación, detalle y dashboard con gráficos Recharts.	\N	["Usuario autenticado crea incidente con todos los campos obligatorios", "Lista paginada con filtros por severidad, estado y asignado", "Solo roles autorizados pueden asignar o cambiar estado", "Dashboard muestra gráficos de incidentes por severidad y estado", "Cada incidente tiene trazabilidad completa (creación, cambios, resolución)"]	high	\N	approved	1	\N	\N	a01	a01	2026-07-28 04:33:17.882	2026-07-28 04:32:30.104	2026-07-28 04:33:17.883
\.


--
-- Data for Name: retrieval_events; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.retrieval_events (id, memory_id, organization_id, query, context, relevance_score, was_useful, source, created_at) FROM stdin;
\.


--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.role_permissions (id, role_id, module, permission, granted) FROM stdin;
8a1db751-b6bf-4445-a910-40177188b6ca	role-root	*	*	t
ff491e4a-0e47-4c10-9288-1e989089bb62	role-admin	admin	*	t
443b548d-b9bf-4131-8ea1-afa7de747eed	role-admin	users	*	t
a43e88fc-1069-4051-9cba-3ce91cb78ef8	role-admin	projects	*	t
7d47cdf2-c978-4688-9231-bdb7f6c55098	role-admin	repositories	*	t
f24439bb-5b97-4d93-b8d2-a43d9876b6e9	role-admin	budgets	*	t
a29e24ed-bfd6-4655-a226-4836715ca0f7	role-admin	providers	*	t
644af70f-7e21-4f47-8f08-0975102ecded	role-admin	audit	read	t
9222a64b-7898-42a3-bb0d-81663845bf0f	role-dev	repositories	read	t
9f222630-e0a7-4ce3-8819-9c4a728f7e1e	role-dev	repositories	write	t
0057bfd9-615d-46bd-841d-3870d0c66956	role-dev	tasks	*	t
83cff940-d935-48dd-8f90-8cee2efdaa04	role-dev	conversations	*	t
1b0a10c5-7b8c-48f5-b44f-c2f2420ca2fd	role-revisor	repositories	read	t
dbb1a97a-8bb5-46c5-aa88-ac7abc0078b6	role-revisor	pull_requests	*	t
d26ec744-f17d-4e70-b108-e2f0fdcd027a	role-revisor	tasks	read	t
f4c57ffa-5d34-472c-8772-90d711e0d27a	role-analista	requirements	*	t
fa609255-42ca-468c-9086-dc032e490dbe	role-analista	conversations	*	t
25b9750e-fa15-4304-b69a-67809ffaeed4	role-analista	projects	read	t
8ab7a80f-b988-43cd-9c87-df84ae45d1d8	role-cliente	conversations	*	t
0891dcf1-9fbc-4afa-8c35-35d9d28aaabd	role-cliente	requirements	read	t
c62d44cb-2078-45f2-ab12-f1fdd20550fc	role-cliente	tasks	read	t
fc5211a6-4e26-4644-8486-0828ba4c2d61	role-agente	repositories	read	t
43b1f5da-6dfa-4331-a6ae-92a70e17e2ee	role-agente	tasks	execute	t
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.roles (id, organization_id, name, description, is_system, created_at, updated_at) FROM stdin;
role-root	00000000-0000-0000-0000-000000000001	Root	Superadmin	t	2026-07-27 21:25:41.53	2026-07-27 21:25:41.53
role-admin	00000000-0000-0000-0000-000000000001	Administrador	Admin	t	2026-07-27 21:25:51.03	2026-07-27 21:25:51.03
role-dev	00000000-0000-0000-0000-000000000001	Desarrollador	Dev	t	2026-07-27 21:25:51.03	2026-07-27 21:25:51.03
role-revisor	00000000-0000-0000-0000-000000000001	Revisor	Revisor	t	2026-07-27 21:25:51.03	2026-07-27 21:25:51.03
role-analista	00000000-0000-0000-0000-000000000001	Analista	Analista	t	2026-07-27 21:25:51.03	2026-07-27 21:25:51.03
role-cliente	00000000-0000-0000-0000-000000000001	Cliente	Cliente	t	2026-07-27 21:25:51.03	2026-07-27 21:25:51.03
role-agente	00000000-0000-0000-0000-000000000001	Agente IA	Agente	t	2026-07-27 21:25:51.03	2026-07-27 21:25:51.03
\.


--
-- Data for Name: skills; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.skills (id, organization_id, name, description, version, source, source_url, source_commit, status, tools, permissions, created_by, reviewed_by, approved_by, created_at, updated_at) FROM stdin;
seed-skill-react	31e3c99a-d6af-4709-8a1d-e657213e5ba0	React Component Generator	Genera componentes React con TypeScript, tests y estilos Tailwind.	1	agent-skills	https://github.com/addyosmani/agent-skills	abc123def	approved	["read_file", "write_file", "execute_command"]	["file:write", "command:execute:npm"]	a01	726894e4-9648-443b-993a-36c651da1b13	a01	2026-07-26 17:30:32.685	2026-07-26 17:30:32.685
\.


--
-- Data for Name: system_settings; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.system_settings (id, organization_id, "group", key, value, encrypted_value, type, is_sensitive, label, description, created_at, updated_at) FROM stdin;
5c36b877-036a-4ef4-a81b-ba5808884d36	31e3c99a-d6af-4709-8a1d-e657213e5ba0	email	host		\N	string	f	Servidor SMTP	\N	2026-07-26 17:30:32.713	2026-07-26 17:30:32.713
ef6edbbc-0a2a-406e-bc1d-8e50b227b1e4	31e3c99a-d6af-4709-8a1d-e657213e5ba0	email	port	587	\N	string	f	Puerto	\N	2026-07-26 17:30:32.721	2026-07-26 17:30:32.721
33aa098c-2a89-4499-a243-497c7bae6ba7	31e3c99a-d6af-4709-8a1d-e657213e5ba0	email	from_name	InverAI Platform	\N	string	f	Nombre remitente	\N	2026-07-26 17:30:32.724	2026-07-26 17:30:32.724
1737f3d0-7218-4d79-9198-9dc042cb96a3	31e3c99a-d6af-4709-8a1d-e657213e5ba0	api_keys	openrouter_key		\N	string	t	OpenRouter API Key	\N	2026-07-26 17:30:32.728	2026-07-26 17:30:32.728
4c0935ac-a39d-414b-9e5c-9f058450e9e0	31e3c99a-d6af-4709-8a1d-e657213e5ba0	api_keys	github_app_id		\N	string	f	GitHub App ID	\N	2026-07-26 17:30:32.732	2026-07-26 17:30:32.732
e8263953-1720-483e-a36a-574978db0ea0	00000000-0000-0000-0000-000000000001	api_keys	openrouter_key	••••••••	\\xab9a34bbd69a6eb214588e978b664829ec92ab354de0d85179326beda5e91b17f73d4619fdd0f5a7bff09c425e5bcb44f5b936ee96fc3c3dc4a2ae1f08a36aa3b9836ee89bbb9119f1469214c53676e998c9af71666fd80982b46046708e2c3d119d145839145116aa	string	t	OpenRouter API Key	\N	2026-07-26 17:59:40.737	2026-07-26 18:14:34.187
061fe549-6f89-4141-9bec-354a4ef8ff9b	00000000-0000-0000-0000-000000000001	email	ssl	true	\N	string	f	\N	\N	2026-07-27 21:23:42.806	2026-07-27 21:23:42.806
\.


--
-- Data for Name: tasks; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.tasks (id, organization_id, project_id, repository_id, requirement_id, type, status, branch, source_branch, target_branch, base_commit, plan, config, limits, correlation_id, created_by, created_at, updated_at, environment_id) FROM stdin;
1775ebef-647e-46f7-a066-d1fd465e382f	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	69cd0319-769a-4dba-a35a-85e8158b0b67	\N	maintenance	failed	\N	main	feat/health-check	\N	\N	{"description": "Agregar endpoint health check"}	{}	task-1785209518828	a01	2026-07-28 03:31:58.829	2026-07-28 03:32:10.725	\N
95b6a0a5-aacc-4b50-8fc9-c14bd995eebb	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	a682bbb0-9a1e-4633-a87b-d7afb5e11f43	7d02d7b2-729f-409e-8ea1-6c6ec1106fe4	maintenance	pending_approval	\N	demo	test	\N	\N	{"model": "nvidia/nemotron-3-ultra-550b-a55b:free", "description": "solo es para ver si funcionan los PR"}	{}	task-1785213937503	a01	2026-07-28 04:45:37.503	2026-07-28 04:45:37.503	\N
a5d45a77-840c-453f-88cf-925b88e7e9c3	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	a682bbb0-9a1e-4633-a87b-d7afb5e11f43	7d02d7b2-729f-409e-8ea1-6c6ec1106fe4	maintenance	pending_approval	\N	demo	test	\N	\N	{"model": "nvidia/nemotron-3-ultra-550b-a55b:free", "description": "solo es para ver si funcionan los PR"}	{}	task-1785213943210	a01	2026-07-28 04:45:43.211	2026-07-28 04:45:43.211	\N
830efb5b-fd06-42de-b1ca-7601865cbaeb	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	a682bbb0-9a1e-4633-a87b-d7afb5e11f43	\N	maintenance	failed	\N	main	feat/test	\N	\N	{"description": "Test"}	{}	task-1785213841750	a01	2026-07-28 04:44:01.751	2026-07-28 04:46:32.859	\N
adf91c1f-b33c-4fc5-8661-a35c5afa3721	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	\N	maintenance	failed	\N	main	feat/test-ia	\N	\N	{"description": "Test"}	{}	task-1785214410192	a01	2026-07-28 04:53:30.193	2026-07-28 04:53:30.852	\N
d77d9731-f06b-4e70-8025-40a60e2e2c15	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	\N	maintenance	failed	\N	main	feat/test-ia-2	\N	\N	{"description": "Test con write"}	{}	task-1785214528589	a01	2026-07-28 04:55:28.59	2026-07-28 04:55:30.854	\N
890360bb-83bb-4934-a54f-779cf36731cb	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	\N	maintenance	failed	\N	main	feat/test-ia-3	\N	\N	{"description": "Test final"}	{}	task-1785214594321	a01	2026-07-28 04:56:34.321	2026-07-28 04:56:37.953	\N
8eb990e7-3e8e-4750-be73-9c9bcd381ada	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	\N	maintenance	failed	\N	main	feat/stub-final	\N	\N	{"description": "Test final"}	{}	task-1785214952886	a01	2026-07-28 05:02:32.887	2026-07-28 05:02:37.412	\N
8f92cca1-f03c-41f2-aea8-832c1b29c490	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	\N	maintenance	failed	\N	main	feat/stub-v2	\N	\N	{"description": "Test"}	{}	task-1785215004114	a01	2026-07-28 05:03:24.115	2026-07-28 05:03:27.23	\N
864cbe3d-0eac-445c-9bcb-88917f31cd7d	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	\N	maintenance	failed	\N	main	feat/stub-v3	\N	\N	{"description": "Test runtime stub v3"}	{}	task-1785215168718	a01	2026-07-28 05:06:08.719	2026-07-28 05:06:10.78	\N
a9e0a791-0c78-44f5-90f8-ab6d60b2b093	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	\N	maintenance	failed	\N	main	feat/stub-ok	\N	\N	{"description": "Test stub OK"}	{}	task-1785215373134	a01	2026-07-28 05:09:33.136	2026-07-28 05:09:39.921	\N
d7ba1254-0419-43a6-8ed1-b05ef8ef8ad5	00000000-0000-0000-0000-000000000001	b66ea6c7-32de-4d86-800a-82384498f86d	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	\N	maintenance	success	\N	main	feat/pr-test	\N	\N	{"description": "Test PR creation"}	{}	task-1785215573820	a01	2026-07-28 05:12:53.822	2026-07-28 05:13:01.593	\N
\.


--
-- Data for Name: tool_calls; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.tool_calls (id, agent_run_id, tool_name, input, output, status, duration_ms, created_at) FROM stdin;
\.


--
-- Data for Name: user_provider_keys; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.user_provider_keys (id, organization_id, user_id, provider, label, api_key_encrypted, created_at, updated_at) FROM stdin;
c499ef8b-166c-49ce-8944-005f27e4e946	00000000-0000-0000-0000-000000000001	a01	github	GitHub PAT	\\x84ba9f8ae2c9c0e88256a53ba2897df8235856ba6b96159092ec1e5977db516f085142cb3a9e370bcd2b9515d34b99af1e4d6ec40a525022c30e257ad00cc5cefb954a3e8e06e7a1d1da99c00d0ab356a93a6193d1871ec996281a12cf1f654e302f8952a614e7c7867656f26e8876ee8fe4502ad6d0e3fc8358e00051	2026-07-28 04:49:59.675	2026-07-28 04:49:59.675
\.


--
-- Data for Name: user_repositories; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.user_repositories (id, user_id, repository_id, permission, created_by, created_at) FROM stdin;
29ae184b-ef2e-4815-a752-eaedbeac2083	a01	69cd0319-769a-4dba-a35a-85e8158b0b67	write	a01	2026-07-28 03:31:58.715
7f32a5d1-f565-4c0e-933c-0e6f1f81214f	a01	32c726e4-c199-4471-bab5-8458037c0e12	write	a01	2026-07-28 04:42:58.294
a4bf410e-08f2-436f-8297-33c1fa10d889	a01	cb03f44a-609a-4262-8d3b-34e47f8f5a73	write	a01	2026-07-28 04:42:58.294
9bcc758a-cc3e-407f-af80-c2abe3f13551	a01	a682bbb0-9a1e-4633-a87b-d7afb5e11f43	write	a01	2026-07-28 04:42:58.294
5ec41a2a-31be-4a71-ac10-3fed76b91bdc	a01	f47a8aeb-ebfe-48a9-b877-7600c47a05c2	write	a01	2026-07-28 04:53:30.169
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: inverai
--

COPY public.users (id, organization_id, email, name, avatar_url, password_hash, must_change_password, token_version, temp_password_expires_at, roles, settings, created_at, updated_at, reset_token, reset_token_expires_at) FROM stdin;
a02	00000000-0000-0000-0000-000000000001	dev@inverai.local	Dev	\N	88450bea226d022528da4b59201c87b3:1fa7903732db1dbef30c35ca7a56cf6da9b6d1d6463ff5c51a03398e94ce431df0974f35f4a685ad34216f6f5302c363cf731cc66ccf9ac1eb4a9dcdf1bfaa82	t	0	\N	["Desarrollador"]	{}	2026-07-24 18:37:27.09	2026-07-26 17:30:32.638	\N	\N
8a7024d0-56c8-4207-8bd0-ac444586cdb6	4a7892c4-3756-4f6a-81e8-93a753c6273a	admin@otraempresa.local	Admin Otra Empresa	\N	88450bea226d022528da4b59201c87b3:1fa7903732db1dbef30c35ca7a56cf6da9b6d1d6463ff5c51a03398e94ce431df0974f35f4a685ad34216f6f5302c363cf731cc66ccf9ac1eb4a9dcdf1bfaa82	t	0	\N	["Administrador"]	{"theme": "system"}	2026-07-26 17:30:32.65	2026-07-26 17:30:32.65	\N	\N
726894e4-9648-443b-993a-36c651da1b13	00000000-0000-0000-0000-000000000001	revisor@inverai.local	Revisor Demo	\N	88450bea226d022528da4b59201c87b3:1fa7903732db1dbef30c35ca7a56cf6da9b6d1d6463ff5c51a03398e94ce431df0974f35f4a685ad34216f6f5302c363cf731cc66ccf9ac1eb4a9dcdf1bfaa82	t	0	\N	["Revisor"]	{"theme": "system"}	2026-07-26 17:30:32.641	2026-07-26 17:30:32.641	\N	\N
cbc1a24d-9274-4b6e-8b40-d581295bf8cd	00000000-0000-0000-0000-000000000001	analista@inverai.local	Analista Demo	\N	88450bea226d022528da4b59201c87b3:1fa7903732db1dbef30c35ca7a56cf6da9b6d1d6463ff5c51a03398e94ce431df0974f35f4a685ad34216f6f5302c363cf731cc66ccf9ac1eb4a9dcdf1bfaa82	t	0	\N	["Analista"]	{"theme": "system"}	2026-07-26 17:30:32.645	2026-07-26 17:30:32.645	\N	\N
92b85e70-1c32-4519-9104-5fe7ec506bf7	00000000-0000-0000-0000-000000000001	cliente@inverai.local	Cliente Demo	\N	88450bea226d022528da4b59201c87b3:1fa7903732db1dbef30c35ca7a56cf6da9b6d1d6463ff5c51a03398e94ce431df0974f35f4a685ad34216f6f5302c363cf731cc66ccf9ac1eb4a9dcdf1bfaa82	t	0	\N	["Cliente"]	{"theme": "system"}	2026-07-26 17:30:32.648	2026-07-26 17:30:32.648	\N	\N
a01	00000000-0000-0000-0000-000000000001	admin@inverai.local	Admin	\N	c6b19fd14fd0fdd901d57e0af155ca42:d030c7fdc8a5d030e56c9b911317f0df9639dcd4593d62c35b30854ac2c81a9e074c37105de5922636838555fc9e9e4fd80b0b354e50b5f5ae6ef1ce921fa70e	f	1	\N	["Root", "Administrador"]	{}	2026-07-24 18:37:27.09	2026-07-27 20:58:58.525	2c60072504d0f2ee2972496b81c8f775427ec657206a0738a5fa0b33aac251df	2026-07-27 21:28:58.523
\.


--
-- Name: agent_runs agent_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.agent_runs
    ADD CONSTRAINT agent_runs_pkey PRIMARY KEY (id);


--
-- Name: ai_models ai_models_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.ai_models
    ADD CONSTRAINT ai_models_pkey PRIMARY KEY (id);


--
-- Name: attachments attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_pkey PRIMARY KEY (id);


--
-- Name: audit_events audit_events_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.audit_events
    ADD CONSTRAINT audit_events_pkey PRIMARY KEY (id);


--
-- Name: budgets budgets_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.budgets
    ADD CONSTRAINT budgets_pkey PRIMARY KEY (id);


--
-- Name: component_registry component_registry_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.component_registry
    ADD CONSTRAINT component_registry_pkey PRIMARY KEY (id);


--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);


--
-- Name: deletion_proofs deletion_proofs_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.deletion_proofs
    ADD CONSTRAINT deletion_proofs_pkey PRIMARY KEY (id);


--
-- Name: document_chunks document_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.document_chunks
    ADD CONSTRAINT document_chunks_pkey PRIMARY KEY (id);


--
-- Name: documents documents_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_pkey PRIMARY KEY (id);


--
-- Name: environments environments_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.environments
    ADD CONSTRAINT environments_pkey PRIMARY KEY (id);


--
-- Name: graphs graphs_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.graphs
    ADD CONSTRAINT graphs_pkey PRIMARY KEY (id);


--
-- Name: memberships memberships_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_pkey PRIMARY KEY (id);


--
-- Name: memories memories_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memories
    ADD CONSTRAINT memories_pkey PRIMARY KEY (id);


--
-- Name: memory_links memory_links_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memory_links
    ADD CONSTRAINT memory_links_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_pkey PRIMARY KEY (id);


--
-- Name: projects projects_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);


--
-- Name: provider_blocks provider_blocks_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.provider_blocks
    ADD CONSTRAINT provider_blocks_pkey PRIMARY KEY (id);


--
-- Name: providers providers_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.providers
    ADD CONSTRAINT providers_pkey PRIMARY KEY (id);


--
-- Name: pull_requests pull_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_pkey PRIMARY KEY (id);


--
-- Name: repositories repositories_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.repositories
    ADD CONSTRAINT repositories_pkey PRIMARY KEY (id);


--
-- Name: requirements requirements_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.requirements
    ADD CONSTRAINT requirements_pkey PRIMARY KEY (id);


--
-- Name: retrieval_events retrieval_events_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.retrieval_events
    ADD CONSTRAINT retrieval_events_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: skills skills_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.skills
    ADD CONSTRAINT skills_pkey PRIMARY KEY (id);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (id);


--
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- Name: tool_calls tool_calls_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.tool_calls
    ADD CONSTRAINT tool_calls_pkey PRIMARY KEY (id);


--
-- Name: environments uq_environments_org_project_name; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.environments
    ADD CONSTRAINT uq_environments_org_project_name UNIQUE (organization_id, project_id, name);


--
-- Name: memberships uq_memberships_user_org; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT uq_memberships_user_org UNIQUE (user_id, organization_id);


--
-- Name: user_provider_keys user_provider_keys_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.user_provider_keys
    ADD CONSTRAINT user_provider_keys_pkey PRIMARY KEY (id);


--
-- Name: user_repositories user_repositories_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.user_repositories
    ADD CONSTRAINT user_repositories_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: agent_runs_task_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX agent_runs_task_id_idx ON public.agent_runs USING btree (task_id);


--
-- Name: ai_models_provider_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX ai_models_provider_id_idx ON public.ai_models USING btree (provider_id);


--
-- Name: audit_events_correlation_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX audit_events_correlation_id_idx ON public.audit_events USING btree (correlation_id);


--
-- Name: audit_events_organization_id_created_at_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX audit_events_organization_id_created_at_idx ON public.audit_events USING btree (organization_id, created_at);


--
-- Name: audit_events_task_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX audit_events_task_id_idx ON public.audit_events USING btree (task_id);


--
-- Name: budgets_organization_id_user_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX budgets_organization_id_user_id_idx ON public.budgets USING btree (organization_id, user_id);


--
-- Name: conversations_organization_id_status_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX conversations_organization_id_status_idx ON public.conversations USING btree (organization_id, status);


--
-- Name: conversations_organization_id_user_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX conversations_organization_id_user_id_idx ON public.conversations USING btree (organization_id, user_id);


--
-- Name: deletion_proofs_organization_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX deletion_proofs_organization_id_idx ON public.deletion_proofs USING btree (organization_id);


--
-- Name: deletion_proofs_resource_type_resource_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX deletion_proofs_resource_type_resource_id_idx ON public.deletion_proofs USING btree (resource_type, resource_id);


--
-- Name: graphs_organization_id_project_id_repository_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX graphs_organization_id_project_id_repository_id_idx ON public.graphs USING btree (organization_id, project_id, repository_id);


--
-- Name: graphs_repository_id_commit_sha_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX graphs_repository_id_commit_sha_idx ON public.graphs USING btree (repository_id, commit_sha);


--
-- Name: idx_agent_runs_environment_id; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX idx_agent_runs_environment_id ON public.agent_runs USING btree (environment_id);


--
-- Name: idx_environments_organization_id; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX idx_environments_organization_id ON public.environments USING btree (organization_id);


--
-- Name: idx_environments_project_id; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX idx_environments_project_id ON public.environments USING btree (project_id);


--
-- Name: idx_memberships_organization_id; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX idx_memberships_organization_id ON public.memberships USING btree (organization_id);


--
-- Name: idx_memberships_user_id; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX idx_memberships_user_id ON public.memberships USING btree (user_id);


--
-- Name: idx_tasks_environment_id; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX idx_tasks_environment_id ON public.tasks USING btree (environment_id);


--
-- Name: memories_organization_id_project_id_type_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX memories_organization_id_project_id_type_idx ON public.memories USING btree (organization_id, project_id, type);


--
-- Name: memory_links_agent_run_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX memory_links_agent_run_id_idx ON public.memory_links USING btree (agent_run_id);


--
-- Name: memory_links_memory_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX memory_links_memory_id_idx ON public.memory_links USING btree (memory_id);


--
-- Name: messages_conversation_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX messages_conversation_id_idx ON public.messages USING btree (conversation_id);


--
-- Name: notifications_organization_id_created_at_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX notifications_organization_id_created_at_idx ON public.notifications USING btree (organization_id, created_at);


--
-- Name: notifications_user_id_read_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX notifications_user_id_read_idx ON public.notifications USING btree (user_id, read);


--
-- Name: organizations_slug_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX organizations_slug_key ON public.organizations USING btree (slug);


--
-- Name: projects_organization_id_slug_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX projects_organization_id_slug_key ON public.projects USING btree (organization_id, slug);


--
-- Name: provider_blocks_organization_id_user_id_provider_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX provider_blocks_organization_id_user_id_provider_key ON public.provider_blocks USING btree (organization_id, user_id, provider);


--
-- Name: providers_organization_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX providers_organization_id_idx ON public.providers USING btree (organization_id);


--
-- Name: pull_requests_repository_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX pull_requests_repository_id_idx ON public.pull_requests USING btree (repository_id);


--
-- Name: pull_requests_task_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX pull_requests_task_id_idx ON public.pull_requests USING btree (task_id);


--
-- Name: repositories_organization_id_full_name_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX repositories_organization_id_full_name_key ON public.repositories USING btree (organization_id, full_name);


--
-- Name: requirements_organization_id_created_by_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX requirements_organization_id_created_by_idx ON public.requirements USING btree (organization_id, created_by);


--
-- Name: requirements_organization_id_status_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX requirements_organization_id_status_idx ON public.requirements USING btree (organization_id, status);


--
-- Name: retrieval_events_created_at_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX retrieval_events_created_at_idx ON public.retrieval_events USING btree (created_at);


--
-- Name: retrieval_events_memory_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX retrieval_events_memory_id_idx ON public.retrieval_events USING btree (memory_id);


--
-- Name: retrieval_events_organization_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX retrieval_events_organization_id_idx ON public.retrieval_events USING btree (organization_id);


--
-- Name: role_permissions_role_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX role_permissions_role_id_idx ON public.role_permissions USING btree (role_id);


--
-- Name: role_permissions_role_id_module_permission_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX role_permissions_role_id_module_permission_key ON public.role_permissions USING btree (role_id, module, permission);


--
-- Name: roles_organization_id_name_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX roles_organization_id_name_key ON public.roles USING btree (organization_id, name);


--
-- Name: system_settings_organization_id_group_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX system_settings_organization_id_group_idx ON public.system_settings USING btree (organization_id, "group");


--
-- Name: system_settings_organization_id_group_key_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX system_settings_organization_id_group_key_key ON public.system_settings USING btree (organization_id, "group", key);


--
-- Name: tasks_organization_id_status_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX tasks_organization_id_status_idx ON public.tasks USING btree (organization_id, status);


--
-- Name: user_provider_keys_organization_id_user_id_provider_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX user_provider_keys_organization_id_user_id_provider_key ON public.user_provider_keys USING btree (organization_id, user_id, provider);


--
-- Name: user_provider_keys_user_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX user_provider_keys_user_id_idx ON public.user_provider_keys USING btree (user_id);


--
-- Name: user_repositories_repository_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX user_repositories_repository_id_idx ON public.user_repositories USING btree (repository_id);


--
-- Name: user_repositories_user_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX user_repositories_user_id_idx ON public.user_repositories USING btree (user_id);


--
-- Name: user_repositories_user_id_repository_id_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX user_repositories_user_id_repository_id_key ON public.user_repositories USING btree (user_id, repository_id);


--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: inverai
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- Name: users_organization_id_idx; Type: INDEX; Schema: public; Owner: inverai
--

CREATE INDEX users_organization_id_idx ON public.users USING btree (organization_id);


--
-- Name: agent_runs agent_runs_environment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.agent_runs
    ADD CONSTRAINT agent_runs_environment_id_fkey FOREIGN KEY (environment_id) REFERENCES public.environments(id) ON DELETE SET NULL;


--
-- Name: agent_runs agent_runs_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.agent_runs
    ADD CONSTRAINT agent_runs_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ai_models ai_models_provider_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.ai_models
    ADD CONSTRAINT ai_models_provider_id_fkey FOREIGN KEY (provider_id) REFERENCES public.providers(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: attachments attachments_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT attachments_message_id_fkey FOREIGN KEY (message_id) REFERENCES public.messages(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: audit_events audit_events_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.audit_events
    ADD CONSTRAINT audit_events_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: budgets budgets_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.budgets
    ADD CONSTRAINT budgets_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: conversations conversations_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: conversations conversations_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: conversations conversations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: deletion_proofs deletion_proofs_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.deletion_proofs
    ADD CONSTRAINT deletion_proofs_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: document_chunks document_chunks_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.document_chunks
    ADD CONSTRAINT document_chunks_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.documents(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: documents documents_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: documents documents_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: environments environments_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.environments
    ADD CONSTRAINT environments_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: environments environments_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.environments
    ADD CONSTRAINT environments_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;


--
-- Name: graphs graphs_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.graphs
    ADD CONSTRAINT graphs_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: graphs graphs_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.graphs
    ADD CONSTRAINT graphs_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: graphs graphs_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.graphs
    ADD CONSTRAINT graphs_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: memberships memberships_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;


--
-- Name: memberships memberships_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memberships
    ADD CONSTRAINT memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: memories memories_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memories
    ADD CONSTRAINT memories_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: memories memories_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memories
    ADD CONSTRAINT memories_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: memory_links memory_links_agent_run_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memory_links
    ADD CONSTRAINT memory_links_agent_run_id_fkey FOREIGN KEY (agent_run_id) REFERENCES public.agent_runs(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: memory_links memory_links_memory_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.memory_links
    ADD CONSTRAINT memory_links_memory_id_fkey FOREIGN KEY (memory_id) REFERENCES public.memories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: messages messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: projects projects_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: provider_blocks provider_blocks_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.provider_blocks
    ADD CONSTRAINT provider_blocks_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: provider_blocks provider_blocks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.provider_blocks
    ADD CONSTRAINT provider_blocks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: providers providers_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.providers
    ADD CONSTRAINT providers_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: pull_requests pull_requests_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: pull_requests pull_requests_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.pull_requests
    ADD CONSTRAINT pull_requests_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: repositories repositories_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.repositories
    ADD CONSTRAINT repositories_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: repositories repositories_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.repositories
    ADD CONSTRAINT repositories_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: requirements requirements_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.requirements
    ADD CONSTRAINT requirements_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: requirements requirements_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.requirements
    ADD CONSTRAINT requirements_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: requirements requirements_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.requirements
    ADD CONSTRAINT requirements_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: requirements requirements_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.requirements
    ADD CONSTRAINT requirements_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: retrieval_events retrieval_events_memory_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.retrieval_events
    ADD CONSTRAINT retrieval_events_memory_id_fkey FOREIGN KEY (memory_id) REFERENCES public.memories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: retrieval_events retrieval_events_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.retrieval_events
    ADD CONSTRAINT retrieval_events_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: skills skills_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.skills
    ADD CONSTRAINT skills_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: tasks tasks_environment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_environment_id_fkey FOREIGN KEY (environment_id) REFERENCES public.environments(id) ON DELETE SET NULL;


--
-- Name: tasks tasks_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: tasks tasks_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: tasks tasks_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: tasks tasks_requirement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES public.requirements(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: tool_calls tool_calls_agent_run_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.tool_calls
    ADD CONSTRAINT tool_calls_agent_run_id_fkey FOREIGN KEY (agent_run_id) REFERENCES public.agent_runs(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: user_provider_keys user_provider_keys_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.user_provider_keys
    ADD CONSTRAINT user_provider_keys_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: user_provider_keys user_provider_keys_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.user_provider_keys
    ADD CONSTRAINT user_provider_keys_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: user_repositories user_repositories_repository_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.user_repositories
    ADD CONSTRAINT user_repositories_repository_id_fkey FOREIGN KEY (repository_id) REFERENCES public.repositories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: user_repositories user_repositories_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.user_repositories
    ADD CONSTRAINT user_repositories_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: users users_organization_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: inverai
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: environments; Type: ROW SECURITY; Schema: public; Owner: inverai
--

ALTER TABLE public.environments ENABLE ROW LEVEL SECURITY;

--
-- Name: environments environments_org_read; Type: POLICY; Schema: public; Owner: inverai
--

CREATE POLICY environments_org_read ON public.environments FOR SELECT USING ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: environments environments_org_write; Type: POLICY; Schema: public; Owner: inverai
--

CREATE POLICY environments_org_write ON public.environments USING ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: memberships; Type: ROW SECURITY; Schema: public; Owner: inverai
--

ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;

--
-- Name: memberships memberships_org_read; Type: POLICY; Schema: public; Owner: inverai
--

CREATE POLICY memberships_org_read ON public.memberships FOR SELECT USING ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- Name: memberships memberships_org_write; Type: POLICY; Schema: public; Owner: inverai
--

CREATE POLICY memberships_org_write ON public.memberships USING ((organization_id = current_setting('app.current_organization_id'::text, true)));


--
-- PostgreSQL database dump complete
--

\unrestrict g4bAOhxCgPQHbvcR7VFEfnxg6vq5soZZ4Duk26PFTj5mFWnHLcsyu9MkPvW59k8

