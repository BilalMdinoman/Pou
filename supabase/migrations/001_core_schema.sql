-- Pöü Phase 3 core schema (apply in Supabase SQL editor or CLI)
-- RLS policies are stubs; refine with operator auth in a follow-up migration.

create extension if not exists "pgcrypto";

create table if not exists workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  display_name text not null,
  full_name text not null,
  organization text,
  job_title text,
  work_email text,
  time_zone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'pending',
  priority text not null default 'medium',
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  full_name text not null,
  organization text,
  job_title text,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  href text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists tasks_workspace_id_idx on tasks(workspace_id);
create index if not exists contacts_workspace_id_idx on contacts(workspace_id);
create index if not exists notifications_workspace_id_idx on notifications(workspace_id);

alter table workspaces enable row level security;
alter table tasks enable row level security;
alter table contacts enable row level security;
alter table notifications enable row level security;