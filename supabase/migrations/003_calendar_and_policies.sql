-- Calendar + text workspace ids (app slugs like daniel-read) + dev RLS

create table if not exists calendar_events (
  id text primary key,
  workspace_id text not null,
  title text not null,
  description text,
  location text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  all_day boolean not null default false,
  calendar_label text,
  custom_category text,
  recurrence text,
  reminder_minutes integer,
  attendees jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists calendar_events_workspace_id_idx on calendar_events(workspace_id);

alter table tasks add column if not exists start_target jsonb;

alter table tasks drop constraint if exists tasks_workspace_id_fkey;
alter table contacts drop constraint if exists contacts_workspace_id_fkey;
alter table notifications drop constraint if exists notifications_workspace_id_fkey;

alter table tasks alter column workspace_id type text using workspace_id::text;
alter table contacts alter column workspace_id type text using workspace_id::text;
alter table notifications alter column workspace_id type text using workspace_id::text;

alter table tasks alter column id type text using id::text;
alter table contacts alter column id type text using id::text;
alter table notifications alter column id type text using id::text;

-- Dev-open policies (tighten with auth in a follow-up migration)
do $$ declare t text; begin
  for t in select unnest(array['tasks','contacts','notifications','calendar_events','workspaces'])
  loop
    execute format('drop policy if exists pou_dev_all on %I', t);
    execute format(
      'create policy pou_dev_all on %I for all using (true) with check (true)',
      t
    );
  end loop;
end $$;