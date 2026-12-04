-- وصل: one private studio per account, one public gallery fed by published rows.

create table if not exists site_profiles (
  user_id text primary key,
  handle text not null unique,
  display_name text not null,
  headline text not null,
  bio text not null,
  location text not null default '',
  status_line text not null default '',
  focus text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists projects (
  id text primary key,
  user_id text not null,
  slug text not null unique,
  title text not null,
  summary text not null,
  body text not null default '',
  kind text not null,
  status text not null default 'draft',
  featured boolean not null default false,
  source text not null default '',
  embed_url text not null default '',
  year text not null default '',
  role_label text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists projects_user_idx on projects (user_id, sort_order);
create index if not exists projects_published_idx on projects (user_id, status);
