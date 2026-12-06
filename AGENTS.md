# AGENTS.md

Guidance for AI coding agents working in this repository. Humans should start with [README.md](README.md).

## Project

TaskHub Pro: a multi-tenant task manager.

- `server/`: NestJS 10 API, MongoDB through Mongoose 8, JWT auth. Node 24.
- `client/`: React 19 + Vite + TypeScript SPA (React Router, TanStack Query, Axios, Tailwind CSS v4, shadcn/ui on Base UI).

The two folders are separate npm projects with their own `package.json` and lockfile. There is no root `package.json` and no workspace setup: run every command inside `server/` or `client/`.

## Commands

```bash
# server/
npm run start:dev     # API on http://localhost:3000, Swagger UI at /docs
npm run build         # nest build -> dist/
npm run lint          # eslint --fix
npm run test:e2e      # all tests (Jest + supertest, in-memory MongoDB)
npm run seed          # WIPES the database in MONGODB_URI, then seeds 6 users + 45 tasks

# client/
npm run dev           # http://localhost:5173
npm run build         # tsc -b && vite build (this is also the type check)
npm run lint          # oxlint
```

- The tests live in `server/test/*.e2e-spec.ts`. There are no unit tests, so `npm test` finds nothing; use `npm run test:e2e`.
- The e2e tests boot the real `AppModule` against `mongodb-memory-server` and set their own env vars. They never touch `.env` or Atlas, so they're safe to run.
- `npm run seed` deletes everything in the configured database. Don't run it against a database you weren't asked to reset.
- The client has no tests yet. Verify client changes with `npm run build`, `npm run lint` and, for UI changes, by running the app.

## Before you finish a change

- Server: `npm run lint`, `npm run build` and `npm run test:e2e` all pass.
- Client: `npm run lint` and `npm run build` pass.
- New API behaviour gets an e2e test in `server/test/`, next to the related tests.
- If the API changes, update the API reference in `README.md`. Swagger updates itself from the DTOs.

## Architecture rules

These are deliberate design decisions. Keep them unless the task is to change them.

### Permissions live in the query

- `server/src/tasks/task-scope.ts` turns the user's role and the requested scope into a Mongo filter:
  - `mine` → `{ ownerId }`
  - `org` → `{ orgId }`
  - `all` → `{}`
- Every task read and write merges that filter into its query: list, update, delete and bulk.
- Never load a task by id alone and then check permissions in code. Use `findOneAndUpdate` / `deleteOne` / `countDocuments` with `{ _id, ...buildWriteFilter(user) }`.
- `orgId` and `ownerId` always come from the JWT (`@CurrentUser()`), never from the request body.

### Status codes

- **403**: the role can't use the requested scope, or bulk update included tasks out of reach.
- **404**: a task that's missing or outside the user's reach. Don't return 403 here; it would confirm the task exists.
- **Bulk updates are all-or-nothing:** count the allowed ids first. If any are out of reach, throw 403 and change nothing.

### Auth

- Every route needs a valid access token unless it's marked `@Public()`. The guards are global, registered as `APP_GUARD` in `app.module.ts`.
- `JwtAuthGuard` is custom (~60 lines). Passport is intentionally not used.
- Access token: 15 min, claims `sub, email, orgId, roles`.
- Refresh token: 7 days. The database stores only its SHA-256 hash.
- Every refresh rotates the token atomically with `findOneAndUpdate`. Reusing a revoked token revokes all of that user's sessions. Don't weaken this.
- Login compares against a dummy bcrypt hash when the user doesn't exist, so response timing doesn't reveal which emails are registered.

### Pagination

- Lists use keyset (cursor) pagination on `updatedAt` + `_id`. The cursor logic is in `server/src/tasks/task-cursor.ts`.
- Fetch `limit + 1` rows to know whether there's another page.
- Don't introduce `skip`/offset pagination or total counts without being asked.
- Indexes are defined in `tasks/schemas/task.schema.ts`. A new query shape should have an index that matches it.

### Validation and errors

- Request bodies and queries are DTO classes with class-validator decorators.
- The global `ValidationPipe` runs with `whitelist`, `forbidNonWhitelisted` and `transform`, so unknown fields are rejected with 400.
- Custom transforms (`CommaList`, `NormalizeTags`, `Trim`) are in `tasks/dto/transforms.ts`.
- Route ids go through `ParseObjectIdPipe`.
- All errors leave through `AllExceptionsFilter` with one shape: `{ statusCode, error, message, details?, path, timestamp }`. Throw Nest HTTP exceptions; don't hand-build error responses.
- Environment variables are validated with Joi in `config/env.validation.ts`. When you add a variable:
  - add it to the Joi schema;
  - add it to `server/.env.example`;
  - add it to `render.yaml`.

### Client

- **Server state:** TanStack Query. List queries use the key `['tasks', params]`. Mutations invalidate `['tasks']` rather than editing the cache by hand.
- **URL state:** filters, search, cursor and page size live in the URL, through `features/tasks/useTaskSearchParams.ts`.
  - Updates read `window.location.search` at call time; don't capture `searchParams` in closures.
  - Any filter change drops the cursor (back to page 1).
- **Tokens:**
  - The access token is kept in memory only.
  - The refresh token is in localStorage (`lib/api/token-store.ts`).
  - The refresh logic in `lib/api/client.ts` is single-flight: one shared promise serves concurrent 401s. Without that, parallel requests would trigger the server's reuse detection.
- **Forms:** React Hook Form + Zod.
- **UI components:**
  - The shadcn/ui components in `components/ui/` are owned source; edit them directly when needed.
  - Use `cn()` for conditional classes and the theme tokens (`bg-primary`, `text-muted-foreground`, `bg-destructive/5`) rather than raw colours, so dark mode keeps working.
- **Routing:** pages are lazy routes in `router.tsx`. Keep new pages lazy so the first load stays small.
- **Imports:** `@/` maps to `client/src/`.

## Code style

- TypeScript everywhere; the server has `strictNullChecks` and `noImplicitAny` on. Avoid `any`.
- Prefer plain, readable code over clever abstractions. This is an evaluation project, and every line should be easy to explain.
- Comments explain *why*, not what.
- Server formatting: Prettier (`npm run format`).

## Git

- One commit per feature or fix. Conventional messages scoped by side, e.g. `feat(server): …`, `fix(client): …`, `docs: …`, `chore: …`, `build: …`.
- Don't rewrite published history.
- Never commit `.env` files, secrets or the MongoDB connection string. Only `.env.example` files are tracked.

## Deployment

The production apps:

- **Client:** Vercel, Root Directory `client`. `client/vercel.json` rewrites every path to `index.html`.
- **API:** Render, configured by `render.yaml`.
- **Database:** MongoDB Atlas.

Pushing to `main` deploys both, so `main` must always build. Production secrets live only in the Render and Vercel dashboards.
