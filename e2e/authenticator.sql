-- PostgREST logs in with this role and then switches to the role in the token.
do $$ begin
  create role e2e_authenticator login noinherit password 'local-tests-only';
exception when duplicate_object then null;
end $$;
grant anon, authenticated, service_role to e2e_authenticator;
