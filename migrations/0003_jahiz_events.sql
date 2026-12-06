-- Minimal operational event log for the protected Jahiz statistics view.
create table if not exists jahiz_events (
  id text primary key,
  event_type text not null,
  user_id text,
  project_id text,
  created_at timestamptz not null default now()
);
create index if not exists jahiz_events_created_idx on jahiz_events (created_at desc);
create index if not exists jahiz_events_type_idx on jahiz_events (event_type, created_at desc);
