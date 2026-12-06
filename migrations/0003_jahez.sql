-- جاهز: profile controls, email verification, traffic for the private vault.

alter table site_profiles add column if not exists avatar_url text not null default '';
alter table site_profiles add column if not exists locale text not null default 'ar';
alter table site_profiles add column if not exists theme text not null default 'dark';
alter table site_profiles add column if not exists craft text not null default 'mix';
alter table site_profiles add column if not exists level text not null default 'starter';
alter table site_profiles add column if not exists tips boolean not null default true;
alter table site_profiles add column if not exists onboarded boolean not null default false;
alter table site_profiles add column if not exists email_verified boolean not null default false;
alter table site_profiles add column if not exists email text not null default '';

create table if not exists email_otps (
  id text primary key,
  user_id text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists email_otps_user_idx on email_otps (user_id, created_at desc);

create table if not exists visitor_sessions (
  id text primary key,
  created_at timestamptz not null default now()
);

create table if not exists traffic (
  id text primary key,
  kind text not null,
  user_id text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists traffic_created_idx on traffic (created_at desc);
