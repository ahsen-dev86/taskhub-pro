# TaskHub Pro

A multi-tenant task manager: a NestJS + MongoDB API and a React client. It has JWT authentication with refresh-token rotation, role-based access (user / manager / admin), cursor pagination, filters, title search, CRUD and bulk updates.

**Live demo:** https://taskhub-pro-pearl.vercel.app (API: https://taskhub-pro-api.onrender.com, docs at [/docs](https://taskhub-pro-api.onrender.com/docs)). Sign in with any demo account below; the login page has a button for each. The API is on a free plan that sleeps when idle, so the first request can take up to a minute.

> **Short version:** [README-SHORT.md](README-SHORT.md) covers setup, the key decisions and trade-offs, and what I'd improve with more time, on one page.

## Contents

1. [Quick start](#quick-start)
2. [Requirements](#requirements)
3. [Environment variables](#environment-variables)
4. [Seed data and demo accounts](#seed-data-and-demo-accounts)
5. [Run commands](#run-commands)
6. [Tests](#tests)
7. [Project structure](#project-structure)
8. [How it works](#how-it-works)
9. [API reference](#api-reference)
10. [Deployment](#deployment)
11. [Design decisions and trade-offs](#design-decisions-and-trade-offs)
12. [Known limitations](#known-limitations)

## Quick start

```bash
git clone https://github.com/ahsen-dev86/taskhub-pro.git
cd taskhub-pro

# 1. API
cd server
npm install
cp .env.example .env        # then set MONGODB_URI and the two JWT secrets
npm run seed                # 6 users, 45 tasks
npm run start:dev           # http://localhost:3000, docs at /docs

# 2. Client (second terminal, from the repo root)
cd client
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:3000
npm run dev                 # http://localhost:5173
```

Open http://localhost:5173 and use one of the demo-account buttons on the login page.

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

## Requirements

- **Node.js 20.19+ or 22.12+** (developed on Node 24) and npm.
- **MongoDB**, either:
  - a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or
  - a local `mongod`, e.g. `MONGODB_URI=mongodb://127.0.0.1:27017/taskhub`.

The tests need neither: they start an in-memory MongoDB.

## Environment variables

### `server/.env`

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `MONGODB_URI` | yes | | Connection string, including the database name (`.../taskhub`) |
| `JWT_ACCESS_SECRET` | yes | | Signs access tokens. At least 16 characters |
| `JWT_REFRESH_SECRET` | yes | | Signs refresh tokens. At least 16 characters, different from the access secret |
| `JWT_ACCESS_TTL` | no | `15m` | Access token lifetime |
| `JWT_REFRESH_TTL` | no | `7d` | Refresh token lifetime |
| `PORT` | no | `3000` | API port |
| `CLIENT_ORIGIN` | no | `http://localhost:5173` | Allowed CORS origins, comma-separated |
| `TRUST_PROXY` | no | `0` | Number of reverse proxies in front of the API (usually `1` when hosted), so rate limiting sees the real client IP |
| `NODE_ENV` | no | `development` | `development`, `production` or `test` |

The API validates these on startup (Joi) and refuses to start if one is missing or invalid.

To generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### `client/.env`

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000` | Base URL of the API |

## Seed data and demo accounts

```bash
cd server
npm run seed
```

The seed **deletes all users, tasks and refresh tokens** and inserts fresh data, so you can run it again at any time to reset the demo. It's deterministic: the same titles, tags and dates (relative to now) every time.

| Email | Role | Org | Sees |
|---|---|---|---|
| admin@orga.com | admin | orgA | every task in every org |
| manager@orga.com | manager | orgA | every orgA task |
| user1@orga.com | user | orgA | own tasks |
| user2@orga.com | user | orgA | own tasks |
| user3@orgb.com | user | orgB | own tasks |
| user4@orgb.com | user | orgB | own tasks |

Password for every account: **`Password1!`**

There are 45 tasks (orgA 30, orgB 15) with mixed statuses, priorities and tags. 12 are overdue and a few have no due date. Some tasks deliberately share the same `updatedAt`, to exercise the cursor's `_id` tie-breaker.

## Run commands

| Where | Command | What it does |
|---|---|---|
| `server/` | `npm run start:dev` | API, restarts on save |
| `server/` | `npm run build`, then `npm run start:prod` | Production build and run (`node dist/main`) |
| `server/` | `npm run seed` | Reset the database to the demo data |
| `server/` | `npm run test:e2e` | End-to-end tests (in-memory MongoDB) |
| `server/` | `npm run lint` | ESLint |
| `client/` | `npm run dev` | Vite dev server on port 5173 |
| `client/` | `npm run build` | Type-check and build into `client/dist` |
| `client/` | `npm run preview` | Serve the production build locally |
| `client/` | `npm run lint` | oxlint |

The API serves interactive docs (Swagger UI) at **http://localhost:3000/docs**, and the OpenAPI JSON at `/docs-json`. To try the protected routes there, click **Authorize** and paste the `accessToken` from `POST /auth/login`.

## Tests

```bash
cd server
npm run test:e2e
```

48 end-to-end tests run against the real Nest app and an in-memory MongoDB ([mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server)), seeded with the same data as `npm run seed`.

> **Slow `npm install`?** In `server/`, `npm install` downloads a MongoDB binary for these tests (several hundred MB; it can take a while). To skip it, install with the environment variable `MONGOMS_DISABLE_POSTINSTALL=1`; the binary is then downloaded the first time you run the tests instead.

What they cover:

- **Auth:** login (including the token claims), the same 401 for a wrong password and an unknown email, `/auth/me`, expired and invalid tokens, refresh rotation, reuse of an old refresh token signing out every session, logout.
- **RBAC:** each role's allowed scopes (403 otherwise). A user can't update or delete another user's task, and a manager can't touch another org's task (404). Admin can.
- **Cursor pagination:** walking every page with Next returns each task exactly once in the right order. Prev returns exactly the previous page. A malformed cursor or out-of-range limit is 400.
- **Filters and search:** several statuses, status + priority, any-of tags, `q` with paging, search within the scope, overdue flag.
- **CRUD:** `orgId` and `ownerId` can't be spoofed, field validation, an edited task moves to the top.
- **Bulk:** one foreign ID → 403 and nothing changes; a manager can update tasks of several owners; body validation.
- **App:** the error shape for 400/401/403/404, Helmet headers, CORS allowlist, public OpenAPI document, health check.

The client has no automated tests; I tested it by hand in the browser as each role.

## Project structure

```
taskhub-pro/
  server/                    NestJS 10 + Mongoose
    src/
      main.ts, app.module.ts, app.setup.ts   bootstrap: Helmet, CORS, validation, error filter, Swagger
      health.controller.ts   GET /health for the host's health check
      config/                env validation (Joi)
      database/              Mongo connection
      common/                decorators (@Public, @Roles, @CurrentUser), guards (JWT, roles),
                             global exception filter, ObjectId pipe, enums
      auth/                  login, refresh (rotation), logout, me; refresh-token schema
      users/                 user schema and service
      tasks/                 controller, service, DTOs
        task-scope.ts        RBAC: the Mongo filter for each role and scope
        task-cursor.ts       encode and decode the pagination cursor
      seed/                  deterministic seed data and the `npm run seed` script
    test/                    e2e tests (auth, tasks, app)
  client/                    React 19 + Vite + TypeScript + Tailwind + shadcn/ui
    src/
      lib/api/               Axios instance with the refresh interceptor, typed API calls
      auth/                  AuthProvider (session restore), RequireAuth (protected routes)
      features/tasks/        table, filters, pagination, dialogs, bulk bar, URL-state hook
      pages/                 LoginPage, TasksPage
      components/            layout, theme toggle, shadcn/ui components
```

## How it works

### Authentication

1. `POST /auth/login` checks the password (bcrypt) and returns a short-lived **access token** (15 min) and a **refresh token** (7 days), signed with different secrets. Claims: `sub`, `email`, `orgId`, `roles`.
2. The refresh token is stored in the database **only as a SHA-256 hash**, with its expiry (a TTL index removes expired ones).
3. `POST /auth/refresh` **rotates**: it revokes the old refresh token and issues a new pair, in one atomic `findOneAndUpdate`. If an already-used refresh token comes back, it was probably stolen, so **all of that user's sessions are revoked**.
4. `POST /auth/logout` revokes the refresh token.

A global `JwtAuthGuard` protects every route unless it's marked `@Public()`. Login is limited to 5 attempts per minute per IP, everything else to 100 requests per minute.

**In the client**, the access token lives only in memory and the refresh token in `localStorage`. On page load the app trades the stored refresh token for a new access token before showing a protected page. An Axios interceptor catches 401 responses, runs **one shared refresh** for every request that failed at the same time, and retries them. (Several parallel refreshes would trip the reuse detection and sign the user out.) If the refresh fails, the user goes to `/login` and comes back to the same filtered view after signing in.

### Access control (RBAC)

| Role | Allowed `scope` | Default | Can read and change |
|---|---|---|---|
| user | `mine` | `mine` | own tasks |
| manager | `mine`, `org` | `org` | every task in their org |
| admin | `mine`, `org`, `all` | `all` | every task |

The rules are in one file, [`server/src/tasks/task-scope.ts`](server/src/tasks/task-scope.ts). It turns the user and scope into a Mongo filter, and that filter is **merged into every query**: list, update, delete and bulk. A task outside your reach is never matched, so there's no "load it, then check permissions" step that someone could forget.

- Asking for a scope your role doesn't allow → **403**.
- Updating or deleting a task outside your reach → **404**, the same as a task that doesn't exist, so the API doesn't reveal what exists in other orgs.
- New tasks always take `orgId` and `ownerId` from the token. The body can't set them, because unknown fields are rejected.

### Cursor pagination

Tasks are always sorted by `updatedAt` descending, then `_id` descending. The `_id` tie-breaker makes the order strict, so no task is skipped or repeated when two have the same timestamp.

The cursor is base64url-encoded JSON, opaque to the client: `{ u: updatedAt, id: _id, d: 'n' | 'p' }`.

- **Next** (`d: 'n'`, built from the last row): `updatedAt < u OR (updatedAt = u AND _id < id)`, sorted descending.
- **Prev** (`d: 'p'`, built from the first row): the same comparison reversed, sorted **ascending**, then the page is reversed back.
- The query fetches `limit + 1` rows to learn whether another page exists without counting. `nextCursor` and `prevCursor` are `null` at the ends.

Indexes, all declared on the schemas:

| Index | Used for |
|---|---|
| `{ orgId: 1, updatedAt: -1, _id: -1 }` | The spec's "orgId + updatedAt", plus `_id` for the cursor: `org` lists |
| `{ orgId: 1, status: 1, priority: 1 }` | The spec's status/priority index |
| `{ title: 'text' }` | The spec's text index: `q` search |
| `{ ownerId: 1, updatedAt: -1, _id: -1 }` | Added: `mine` lists, sorted by the index instead of in memory |
| `{ updatedAt: -1, _id: -1 }` | Added: admin `all` lists |
| `User.email` (unique) | Login lookup |

### Client

- **The URL holds the state.** For example `/tasks?scope=org&status=todo,in_progress&tags=bug&q=login&cursor=…&limit=20`. Filters and the current page survive a reload, can be shared as a link, and work with the back button. Changing a filter goes back to page 1; Next and Previous only change the cursor.
- **TanStack Query** caches each list by its parameters, keeps the current page on screen while the next one loads, and refetches the lists after every create, edit, delete or bulk update.
- **States:** skeleton rows while loading; an empty state (with "Clear filters" when filters are on); an error state with Retry; a "you don't have access" panel for 403; an "invalid link" panel for a bad URL (400). When the session expires, a toast appears and the login page opens.
- **Role-aware tabs:** users see only their own tasks, managers get My / Org tabs, admins also get All. The Owner column appears outside "My tasks".
- **Overdue tasks** (due date passed, not done) get a red tint and an "Overdue" badge.
- **Forms** use React Hook Form + Zod with the same limits as the API's DTOs. A due date is a calendar day, saved as the end of that day in the user's timezone, so a task only becomes overdue once its day is over.
- **Bulk updates:** select rows with the checkboxes, then set status or priority for all of them.
- Search waits until you stop typing for 300 ms. Dark mode follows the system and has a toggle.

## API reference

Base URL: `http://localhost:3000`. Every route except login, refresh and logout needs an `Authorization: Bearer <accessToken>` header. Bodies are JSON.

### Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/login` | `{ email, password }` | `200 { accessToken, refreshToken, user }`. `401` for bad credentials, `429` after 5 attempts in a minute |
| POST | `/auth/refresh` | `{ refreshToken }` | `200 { accessToken, refreshToken }`: a new pair; the old refresh token stops working. `401` if expired, revoked or reused |
| POST | `/auth/logout` | `{ refreshToken }` | `204` |
| GET | `/auth/me` | | `200 user` |

`user` is `{ id, email, orgId, roles, createdAt }` (never the password hash).

### Tasks

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/tasks` | query parameters below | `200 { items: Task[], scope, nextCursor, prevCursor }` |
| POST | `/tasks` | `{ title, status?, priority?, tags?, dueDate? }` | `201 Task`, owned by the caller, in the caller's org |
| PATCH | `/tasks/bulk` | `{ ids: string[], set: { status?, priority? } }` | `200 { matched, modified }` |
| PATCH | `/tasks/:id` | any of the create fields; `dueDate: null` clears it | `200 Task` |
| DELETE | `/tasks/:id` | | `204` |

**`GET /tasks` query parameters**

| Param | Example | Notes |
|---|---|---|
| `scope` | `org` | `mine`, `org` or `all`. Defaults to the widest scope the role allows; a scope the role doesn't allow is `403` |
| `status` | `todo,in_progress` | Comma-separated: `todo`, `in_progress`, `done` |
| `priority` | `high` | Comma-separated: `low`, `medium`, `high` |
| `tags` | `bug,frontend` | Comma-separated; matches tasks with **any** of the tags |
| `q` | `login` | Full-text search on the title (whole words) |
| `cursor` | | `nextCursor` or `prevCursor` from the previous response |
| `limit` | `20` | 1 to 100, default 20 |

The filters combine with AND:

```http
GET /tasks?scope=org&status=todo,in_progress&tags=bug&q=login&limit=20
```

**Task**

```json
{
  "id": "6752b1f0c2a4e1d3f8a9b0c1",
  "orgId": "orgA",
  "owner": { "id": "6752b1f0c2a4e1d3f8a9b0aa", "email": "user1@orga.com" },
  "title": "Fix login redirect loop on Safari",
  "status": "in_progress",
  "priority": "high",
  "tags": ["bug", "frontend"],
  "dueDate": "2026-12-03T18:59:59.999Z",
  "isOverdue": true,
  "createdAt": "2026-11-28T10:00:00.000Z",
  "updatedAt": "2026-12-04T09:15:00.000Z"
}
```

**Validation:**
- `title`: 1–200 characters.
- `tags`: up to 10, each 1–30 characters, stored trimmed, lowercase and without duplicates.
- `dueDate`: an ISO 8601 date.
- Bulk `ids`: 1–100 unique ObjectIds; `set` needs at least one field.
- Unknown fields are rejected.

**Bulk is all-or-nothing:** if any ID is outside the caller's reach or doesn't exist, the response is `403` and no task changes.

### Errors

Every error has the same shape:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "details": ["limit must not be greater than 100"],
  "path": "/tasks?limit=500",
  "timestamp": "2026-12-05T10:00:00.000Z"
}
```

| Status | When |
|---|---|
| 400 | Invalid body or query, invalid cursor, malformed ID |
| 401 | Missing, invalid or expired access token; wrong login; bad refresh token |
| 403 | Scope not allowed for the role; bulk update including an inaccessible task |
| 404 | The task doesn't exist or is outside your reach |
| 429 | Rate limit exceeded |

## Deployment

The client is deployed on **Vercel** (static files on a CDN) and the API on **Render** (a long-running Node server), with the database on **MongoDB Atlas**.

I didn't put the API on Vercel as serverless functions: the login rate limit is counted in the server's memory, which serverless instances keep resetting, and every cold start would open a new database connection. A normal Node server needs no code changes for either.

### API on Render

The repo has a [`render.yaml`](render.yaml) Blueprint: in Render, choose **New → Blueprint** and pick the repo. It creates a free web service in the Singapore region (closest to the Atlas cluster in Mumbai) with:

- build `npm ci --include=dev && npm run build`, start `npm run start:prod`, root directory `server`
- health check on `GET /health` (returns 503 if the database is disconnected)
- `NODE_ENV=production`, `TRUST_PROXY=1` (Render sits behind one proxy), and randomly generated JWT secrets
- `MONGOMS_DISABLE_POSTINSTALL=1`, so builds skip the test-only MongoDB download

It asks for two values:

| Variable | Value |
|---|---|
| `MONGODB_URI` | The Atlas connection string |
| `CLIENT_ORIGIN` | The Vercel URL, e.g. `https://taskhub-pro-pearl.vercel.app` (comma-separate several) |

In Atlas, **Network Access** must allow `0.0.0.0/0`, because Render's free tier has no fixed outgoing IP. The database user's password still protects it.

Seed the production database once, from your machine, with `MONGODB_URI` pointing at it: `npm run seed`.

The free plan sleeps after 15 minutes without traffic; the next request takes up to a minute while it starts.

### Client on Vercel

Import the repo in Vercel with:

| Setting | Value |
|---|---|
| Root Directory | `client` |
| Framework preset | Vite (build `npm run build`, output `dist`) |
| Environment variable | `VITE_API_URL` = the Render URL, e.g. `https://taskhub-pro-api.onrender.com` |

[`client/vercel.json`](client/vercel.json) sends every path to `index.html`, so reloading `/tasks` works (the routes exist only in the React app).

On Vercel's free (Hobby) plan, a **private** repository only auto-deploys commits whose Git author is the Vercel account's own GitHub user; commits by anyone else are blocked ("not a member of the team"). Commit with that GitHub account's identity, make the repository public, or redeploy from the Vercel dashboard.

Because the refresh token is sent in the request body rather than a cookie, the client and API work across different domains (vercel.app and onrender.com) with no cookie or `SameSite` setup.

## Design decisions and trade-offs

**Mongoose rather than Prisma.** Compound and text indexes are declared right on the schemas. Prisma's MongoDB support needs a replica set and has weak text-index support.

**A small custom JWT guard rather than Passport.** It's about 60 lines and every step is visible, with no strategy indirection.

**Refresh token in `localStorage`, access token in memory.** This survives a page reload without cookie and CORS setup. The cost: a script injected into the page (XSS) could read the refresh token. Hashing it in the database, rotating it on every use, and revoking every session on reuse limit the damage, because a stolen token works at most once. An `httpOnly` cookie would be safer.

**403 for a forbidden scope, 404 for an out-of-reach task.** Asking for `scope=all` as a manager is a clear mistake worth explaining. A request for another org's task ID shouldn't confirm that the task exists.

**All-or-nothing bulk updates.** A partial result ("17 of 20 changed") is harder to understand and to undo. The API counts the accessible IDs first and only updates when every ID is accessible.

**Sorting by `updatedAt`.** The spec asks for it. Editing a task moves it to the top, so pages can shift between requests. Search results use the same order, not relevance, so the same cursor logic works for them.

**`$text` search.** It uses the required text index and is fast, but matches whole words only: `log` doesn't find "login". A regex would match parts of words but can't use an index.

**No total count.** Counting on every request is expensive on large collections, and cursor pagination doesn't need it. The UI shows Previous / Next and "N tasks on this page".

**Two extra indexes.** They let the `mine` and `all` lists use an index for sorting; without them MongoDB would sort in memory.

**Refetch instead of updating the cache by hand.** An edit changes `updatedAt`, which moves the task in the sort order, possibly to another page. Refetching after a change is the only way to show the true order.

**Selection is per page.** Bulk actions apply to rows selected on the current page, and the selection clears when the filters or page change. A bulk update never touches rows you can't see.

## Known limitations

- The client has no automated tests (the API has 48 e2e tests).
- Search matches whole words only, and results aren't ranked by relevance.
- Pages can shift if tasks are edited while you're paging.
- There's no user or org management; users come from the seed.
- In development, React logs a warning about the dark-mode library's inline `<script>`. It doesn't affect anything.
