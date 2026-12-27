-- Pairing codes are only touched by the server with the service role, so the
-- table has Row Level Security enabled and no policies.
create table public.assistant_pairing_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null
);

create table public.assistant_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

create index assistant_devices_user_id_idx
  on public.assistant_devices(user_id);

-- The id comes from the device. It is unique per user so that resending a
-- session never duplicates it.
create table public.work_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  seconds integer not null check (seconds between 1 and 86400),
  ended_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index work_sessions_user_ended_at_idx
  on public.work_sessions(user_id, ended_at desc);

alter table public.assistant_pairing_codes enable row level security;
alter table public.assistant_devices enable row level security;
alter table public.work_sessions enable row level security;

create policy "Users can read their own assistant devices"
  on public.assistant_devices for select
  using ((select auth.uid()) = user_id);

create policy "Users can delete their own assistant devices"
  on public.assistant_devices for delete
  using ((select auth.uid()) = user_id);

create policy "Users can read their own work sessions"
  on public.work_sessions for select
  using ((select auth.uid()) = user_id);

create policy "Users can delete their own work sessions"
  on public.work_sessions for delete
  using ((select auth.uid()) = user_id);

-- Explicit grants, so the tables do not depend on the project's default
-- privileges for new tables. Row Level Security still limits the rows.
revoke all on public.assistant_pairing_codes, public.assistant_devices,
  public.work_sessions from anon, authenticated;
grant select, delete on public.assistant_devices, public.work_sessions
  to authenticated;
grant select, insert, update, delete on public.assistant_pairing_codes,
  public.assistant_devices, public.work_sessions to service_role;
