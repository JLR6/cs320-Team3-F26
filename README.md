# cs320-Team3-F26

A LeetCode-inspired social platform for sharing completed coding problems, following other users, joining families, and participating in coding challenges.

## Current features

- Supabase authentication, account settings, and user profiles.
- Public and following feeds, posts, comments, likes, and audio attachments.
- Problem tracking and LeetCode integration.
- Families, membership roles, challenges, and leaderboard UI.
- A local leaderboard preview with sample data and editable family settings.

## Project structure

```text
cs320-Team3-F26/
├── backend/     # NestJS API, feature modules, and backend tests
├── frontend/    # Next.js App Router, React UI, and frontend tests
├── supabase/    # Database configuration and migrations
├── docs/        # CI and development documentation
└── scripts/     # CI helpers
```

## Requirements

- Node.js 24 (see `.nvmrc`).
- npm for the backend and pnpm 10.34.6 for the frontend.
- A configured Supabase project with this repository's database schema. Running Supabase locally also requires Docker and the Supabase CLI.

Commands below run from the repository root. If you use nvm, select the runtime with `nvm use`.

## Install dependencies

```sh
npm ci --prefix backend
npm exec --yes --package=pnpm@10.34.6 -- pnpm --dir frontend install --frozen-lockfile
```

The frontend commands use pinned pnpm through npm exec, so a global pnpm installation is optional.

## Configure the environment

Copy the environment templates:

```sh
cp frontend/.env.example frontend/.env.local
cp backend/.env.example backend/.env.local
```

Fill in `frontend/.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=<Supabase project URL>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<Supabase publishable key>
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Add the backend's required Supabase settings to `backend/.env.local`; its template currently lists only CORS settings:

```dotenv
SUPABASE_URL=<same Supabase project URL>
SUPABASE_ANON_KEY=<Supabase anon key>
CORS_ORIGINS=http://localhost:3000,https://localhost:3000
PORT=3001
```

Backend operations that use the admin client also require `SUPABASE_SERVICE_ROLE_KEY`. Administrative problem endpoints use `ADMIN_API_KEY`. Keep these values in the backend environment and never commit credentials.

Use matching frontend and backend Supabase projects. Database migrations live in `supabase/migrations/`. For a disposable local integration environment, see [CI setup](docs/ci.md).

## Run locally

Start the backend in one terminal:

```sh
npm --prefix backend run build
npm --prefix backend start
```

Start the frontend in another terminal:

```sh
npm exec --yes --package=pnpm@10.34.6 -- pnpm --dir frontend dev
```

Open [the application](http://localhost:3000). The backend listens on port 3001 by default. Rebuild and restart the backend after backend source changes.

### Leaderboard demo

With the frontend running and its Supabase environment configured, open [the leaderboard demo](http://localhost:3000/family/demo/leaderboard).

This public preview uses sample scores and local state. You can edit the family name and preview membership changes; changes disappear on reload, and invitation previews send no emails. The preview does not require the backend API to run. Full application features require the backend and Supabase.

## Checks and tests

```sh
npm --prefix backend run lint
npm --prefix backend run typecheck
npm --prefix backend test
npm --prefix backend run build

npm exec --yes --package=pnpm@10.34.6 -- pnpm --dir frontend run format:check
npm exec --yes --package=pnpm@10.34.6 -- pnpm --dir frontend run lint
npm exec --yes --package=pnpm@10.34.6 -- pnpm --dir frontend run typecheck
npm exec --yes --package=pnpm@10.34.6 -- pnpm --dir frontend test
npm exec --yes --package=pnpm@10.34.6 -- pnpm --dir frontend run build
```

Both applications contain Vitest unit tests. Coverage scripts enforce 90% thresholds. Backend integration tests and frontend Playwright tests have separate scripts; see [CI setup](docs/ci.md) for their environment and commands.

GitHub Actions runs on pull requests and pushes to `main` and `dev`. Bootstrap mode is currently enabled: dependency audits, linting, type checks, builds, frontend formatting, and CI-helper tests run, while application coverage, integration, and E2E checks are skipped. See [the workflow](.github/workflows/ci.yml) for the current enforcement settings.

## Further documentation

- [Frontend setup and families API](frontend/README.md)
- [CI setup and integration environment](docs/ci.md)
- [Backend feature documentation](backend/modules/)
- [LeetCode integration](backend/modules/problems/LEETCODE_INTEGRATION.md)
