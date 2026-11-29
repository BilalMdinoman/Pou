create table if not exists email_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  display_name text not null,
  email_address text not null,
  provider text not null default 'google',
  account_purpose text,
  is_primary boolean not null default false,
  connection_status text not null default 'disconnected',
  sync_status text not null default 'idle',
  connected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, email_address)
);

create table if not exists email_oauth_credentials (
  id uuid primary key default gen_random_uuid(),
  email_account_id uuid not null references email_accounts(id) on delete cascade,
  refresh_token text not null,
  access_token text,
  expires_at timestamptz,
  scope text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists email_threads (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  email_account_id uuid not null references email_accounts(id) on delete cascade,
  provider_thread_id text not null,
  subject text,
  snippet text,
  last_message_at timestamptz,
  is_unread boolean not null default true,
  is_starred boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (email_account_id, provider_thread_id)
);

alter table email_accounts enable row level security;
alter table email_oauth_credentials enable row level security;
alter table email_threads enable row level security;