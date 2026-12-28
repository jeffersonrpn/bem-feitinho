-- The minimum of a Supabase project needed to run the migrations on a plain
-- PostgreSQL server.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (
  id uuid primary key,
  raw_user_meta_data jsonb,
  created_at timestamptz not null default now()
);
create function auth.uid() returns uuid language sql stable as $$
  select (
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;
grant usage on schema public, auth to anon, authenticated, service_role;
-- Supabase grants every table to its API roles by default.
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
