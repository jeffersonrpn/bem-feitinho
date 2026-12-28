-- Projects group the timed parts (work_sessions) and price calculations.
-- This migration only adds things, so the current site and device keep working.

-- The id may come from the device. It is unique per user so that resending a
-- project never duplicates it.
create table public.projects (
  user_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  calculator_id text not null,
  -- Null while the project is in progress.
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  -- When the project was created or last reopened.
  activated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- The composite keys guarantee that a part or a calculation only points to a
-- project of the same person. Deleting a project keeps both, without a project.
alter table public.work_sessions
  add column project_id uuid,
  add constraint work_sessions_project_fkey
    foreign key (user_id, project_id)
    references public.projects(user_id, id)
    on delete set null (project_id);

create index work_sessions_user_project_idx
  on public.work_sessions(user_id, project_id);

alter table public.calculations
  add column project_id uuid,
  add constraint calculations_project_fkey
    foreign key (user_id, project_id)
    references public.projects(user_id, id)
    on delete set null (project_id);

create index calculations_user_project_idx
  on public.calculations(user_id, project_id);

alter table public.projects enable row level security;

create policy "Users can manage their own projects"
  on public.projects for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can insert their own work sessions"
  on public.work_sessions for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own work sessions"
  on public.work_sessions for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.projects from anon, authenticated;
grant select, insert, delete, update (name, finished_at, activated_at)
  on public.projects to authenticated;
grant select, insert, update, delete on public.projects to service_role;
grant insert, update (seconds, ended_at, project_id)
  on public.work_sessions to authenticated;

-- The total of a project is always the sum of its parts.
create view public.project_summaries
with (security_invoker = true) as
select
  project.user_id,
  project.id,
  project.name,
  project.calculator_id,
  project.finished_at,
  project.created_at,
  coalesce(sum(part.seconds), 0)::bigint as total_seconds,
  count(part.id)::integer as part_count,
  max(part.ended_at) as last_part_at,
  greatest(project.activated_at, max(part.ended_at)) as last_used_at
from public.projects as project
left join public.work_sessions as part
  on part.user_id = project.user_id and part.project_id = project.id
group by project.user_id, project.id;

revoke all on public.project_summaries from anon, authenticated;
grant select on public.project_summaries to authenticated, service_role;

-- Creates a project from a saved calculation and links both in one step.
-- Calling it again returns the project that is already linked.
create function public.create_project_from_calculation(p_calculation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  calculation public.calculations;
  new_project_id uuid;
begin
  select * into calculation
  from public.calculations
  where id = p_calculation_id and user_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'calculation not found' using errcode = 'P0002';
  end if;

  if calculation.project_id is not null then
    return calculation.project_id;
  end if;

  insert into public.projects (user_id, name, calculator_id)
  values (
    calculation.user_id,
    left(btrim(calculation.project_name), 120),
    calculation.calculator_id
  )
  returning id into new_project_id;

  update public.calculations
  set project_id = new_project_id
  where id = calculation.id;

  return new_project_id;
end;
$$;

revoke all on function public.create_project_from_calculation(uuid)
  from public, anon;
grant execute on function public.create_project_from_calculation(uuid)
  to authenticated;
