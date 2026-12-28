-- Rules of the projects migration. Any failed assert stops psql with an error.
\set ana '11111111-1111-4111-8111-111111111111'
\set bia '22222222-2222-4222-8222-222222222222'

begin;

insert into auth.users (id) values (:'ana'), (:'bia');
insert into public.calculations (
  id, user_id, calculator_id, input_snapshot, result_snapshot,
  complexity_score, effort_multiplier, suggested_total, adjusted_total,
  project_name
) values (
  'cccccccc-0000-4000-8000-000000000001', :'ana', 'crochet', '{}', '{}',
  3, 1, 100, 100, ' Manta '
);
-- A part sent before projects existed.
insert into public.work_sessions (user_id, id, seconds)
values (:'ana', 'aaaaaaaa-0000-4000-8000-000000000001', 60);

create function pg_temp.fails_with(statement text, state text)
returns boolean language plpgsql as $$
begin
  execute statement;
  return false;
exception when others then
  return sqlstate = state;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', format('{"sub":"%s"}', :'ana'), true);

insert into public.projects (user_id, id, name, calculator_id) values
  (:'ana', 'bbbbbbbb-0000-4000-8000-000000000001', 'Touca', 'crochet'),
  (:'ana', 'bbbbbbbb-0000-4000-8000-000000000002', 'Bolsa', 'crochet');
insert into public.work_sessions (user_id, id, seconds, project_id) values
  (:'ana', 'aaaaaaaa-0000-4000-8000-000000000002', 86400, 'bbbbbbbb-0000-4000-8000-000000000001'),
  (:'ana', 'aaaaaaaa-0000-4000-8000-000000000003', 100, 'bbbbbbbb-0000-4000-8000-000000000001');

do $$
declare
  touca constant uuid := 'bbbbbbbb-0000-4000-8000-000000000001';
  bolsa constant uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  linked uuid;
begin
  -- RN-03 and RN-05: the total is the sum and may pass 24 hours.
  assert (select total_seconds from public.project_summaries where id = touca) = 86500;
  assert (select total_seconds from public.project_summaries where id = bolsa) = 0;

  -- RN-06: older parts have no project.
  assert (select count(*) from public.work_sessions where project_id is null) = 1;

  -- UC-18: moving a part changes both totals.
  update public.work_sessions set project_id = bolsa
  where id = 'aaaaaaaa-0000-4000-8000-000000000003';
  assert (select total_seconds from public.project_summaries where id = touca) = 86400;
  assert (select total_seconds from public.project_summaries where id = bolsa) = 100;

  -- RN-05: each part has from 1 second to 24 hours.
  assert pg_temp.fails_with(
    'update public.work_sessions set seconds = 86401', '23514');

  -- UC-02: the project is created once and linked to the calculation.
  linked := public.create_project_from_calculation('cccccccc-0000-4000-8000-000000000001');
  assert linked = public.create_project_from_calculation('cccccccc-0000-4000-8000-000000000001');
  assert (select name = 'Manta' and calculator_id = 'crochet' from public.projects where id = linked);
  assert (select project_id = linked from public.calculations);

  -- UC-06: deleting a project keeps its parts and calculations.
  delete from public.projects where id in (touca, linked);
  assert (select count(*) from public.work_sessions) = 3;
  assert (select count(*) from public.work_sessions where project_id is null) = 2;
  assert (select project_id is null from public.calculations);
end;
$$;

-- Another person sees nothing and cannot point to someone else's project.
select set_config('request.jwt.claims', format('{"sub":"%s"}', :'bia'), true);
do $$
begin
  assert (select count(*) from public.projects) = 0;
  assert (select count(*) from public.project_summaries) = 0;
  assert pg_temp.fails_with(
    'insert into public.work_sessions (user_id, id, seconds, project_id) values (
      ''22222222-2222-4222-8222-222222222222'', gen_random_uuid(), 60,
      ''bbbbbbbb-0000-4000-8000-000000000002'')', '23503');
  assert pg_temp.fails_with(
    'insert into public.projects (user_id, name, calculator_id) values (
      ''11111111-1111-4111-8111-111111111111'', ''x'', ''crochet'')', '42501');
  assert pg_temp.fails_with(
    'select public.create_project_from_calculation(''cccccccc-0000-4000-8000-000000000001'')',
    'P0002');
end;
$$;

-- Without a login there is no access at all.
set local role anon;
do $$
begin
  assert pg_temp.fails_with('select * from public.projects', '42501');
  assert pg_temp.fails_with('select * from public.project_summaries', '42501');
  assert pg_temp.fails_with(
    'select public.create_project_from_calculation(gen_random_uuid())', '42501');
end;
$$;

rollback;
\echo 'projects: ok'
