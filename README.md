This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash

yarn dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Supabase Authentication

The calculator can be used anonymously. To enable saving estimates, create a
Supabase project and enable Google in **Authentication > Providers** using a
Google OAuth client ID and secret.

In Google Cloud, add Supabase's callback as an **Authorized redirect URI**:

- `https://<project-ref>.supabase.co/auth/v1/callback`

In Supabase **Authentication > URL Configuration**, add the application URLs
to the redirect allow list:

- `http://localhost:3000/auth/callback`
- `https://bem-feitinho.vercel.app/auth/callback`

Configure the Google OAuth client in Supabase rather than in this repository.
The OAuth client secret must never be committed or exposed in browser code. If
a secret has been shared publicly, revoke it and create a replacement first.

Copy `.env.example` to `.env.local` and fill in the Supabase project values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Set the same variables in the Vercel project environment settings for Preview
and Production deployments.

## Daily Supabase report and keep-alive

The scheduled report stores the previous calendar day's metrics in
`daily_reports`, using the `America/Sao_Paulo` time zone. It is refreshed three
times per day and is idempotent, so repeated executions update the same row.

Apply all database migrations in `supabase/migrations/` in chronological order
before enabling the workflow. Configure these additional Vercel Production environment variables:

```bash
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
CRON_SECRET=your-long-random-cron-secret
```

`SUPABASE_SERVICE_ROLE_KEY` is the Supabase service-role key and must remain
server-only. `CRON_SECRET` must be a distinct, long random value. Do not use a
`NEXT_PUBLIC_` prefix for either secret.

In the GitHub repository, create Actions secrets with these names:

- `CRON_ENDPOINT`: the production URL ending in `/api/cron/daily-report`, for
  example `https://bem-feitinho.vercel.app/api/cron/daily-report`.
- `CRON_SECRET`: the same value configured in Vercel.

The workflow runs at 03:15, 11:15, and 19:15 UTC. To validate it after deploy,
open **Actions > Refresh daily Supabase report > Run workflow**, then confirm
that the workflow succeeded and that `daily_reports` has one row for the prior
São Paulo date. Re-running it must update that row rather than create another.

### Database migration

Apply all SQL files in `supabase/migrations/` in chronological order in the
Supabase SQL editor before enabling saves. They create the profile and
calculation tables, add per-user Row Level Security policies, create profiles
for new users, and track whether a saved price was entered by the user or came
from the calculator.

## Assistant device

The firmware is in [`assistente/`](assistente/). For wiring and soldering, see the
[pinout guide](assistente/PINAGEM.md). To build your own, start with the
[bill of materials](assistente/MATERIAIS.md). Both are in Portuguese.

Signed-in users pair the ESP32 assistant at `/assistente`: the site shows an
4-digit code, valid for 5 minutes, and the device exchanges it for its own
token. The device then sends timed work sessions, which can fill in the time
fields of the calculators.

- `POST /api/dispositivo/parear`
- `POST /api/dispositivo/sessoes`
- `GET` and `POST /api/dispositivo/projetos`
- `POST /api/dispositivo/projetos/concluir`

The request formats are in `src/lib/assistant/contract.ts`. These endpoints
need `SUPABASE_SERVICE_ROLE_KEY` and the migrations
`202612270001_create_assistant_devices.sql` and
`202612280001_create_projects.sql`.

### Database tests

`supabase/tests/run.sh` applies every migration to an empty local PostgreSQL
database (15 or newer) and checks the project rules and the access policies.
It uses the `PG*` variables; never point it at the Supabase project.

### Browser tests

`yarn test:e2e` runs the use cases in a real browser, against the built site
and a local database. It also compiles the assistant's real logic
(`assistente/*.h`) and connects it to that site, so a change on either side
that breaks the contract fails here. It needs:

- a local PostgreSQL 15 or newer, reached through the `PG*` variables. The
  database `bem_feitinho_e2e` is erased on every run;
- [PostgREST](https://github.com/PostgREST/postgrest/releases) in the `PATH`,
  or its location in `POSTGREST`;
- `g++` with C++20, and `npx playwright install chromium`.

It never connects to the Supabase project set in `.env`.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
