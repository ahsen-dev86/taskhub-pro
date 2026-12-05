# TaskHub Pro: short README

NestJS + MongoDB API and React client for multi-tenant task management. The full [README](README.md) has the environment variables, API reference and implementation details.

**Live demo:** https://taskhub-pro-pearl.vercel.app (the free API sleeps when idle; the first request can take up to a minute).

## Set up and run

You need Node.js 20.19+ or 22.12+ and a MongoDB connection string (a free Atlas cluster or a local `mongod`).

```bash
# API
cd server
npm install
cp .env.example .env     # set MONGODB_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
npm run seed             # resets the database: 6 users, 45 tasks
npm run start:dev        # http://localhost:3000  (Swagger UI at /docs)

# Client, in a second terminal
cd client
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:3000
npm run dev              # http://localhost:5173
```

Sign in with any seeded account (password `Password1!`), or use the demo buttons on the login page:

- `admin@orga.com`: all orgs
- `manager@orga.com`: all of orgA
- `user1@orga.com`, `user2@orga.com`, `user3@orgb.com`, `user4@orgb.com`: own tasks only

Deployment: client on Vercel, API on Render (`render.yaml`), database on Atlas; see [Deployment](README.md#deployment).

Tests: `cd server && npm run test:e2e` (48 end-to-end tests on an in-memory MongoDB; no database setup needed).

## Key decisions and trade-offs

**Permissions live inside the database query.** One function builds a Mongo filter from the user's role and the requested scope, and every read, update, delete and bulk update merges it into its query. A task you can't access is simply never matched, so there's no separate permission check to forget.

**403 vs 404.** Asking for a scope your role doesn't have (a manager asking for `all`) returns 403 with an explanation. Editing a task in another org returns 404, the same as a missing task, so the API doesn't confirm that it exists.

**Bulk updates are all-or-nothing.** If any selected task is outside your reach, nothing changes (403). Partial updates are harder to understand and to undo.

**Cursor pagination on `updatedAt` + `_id`.** The `_id` tie-breaker keeps the order strict, so no task is skipped or repeated. Fetching one extra row tells me whether there's a next page without counting. Trade-offs: no page numbers or total, and editing a task moves it to the top, so pages can shift while you browse. Search results use the same order rather than relevance, so the same cursor logic works for them.

**Refresh tokens: `localStorage`, hashed, rotated.** The access token (15 min) stays in memory; the refresh token (7 days) is in `localStorage`, so a reload keeps you signed in without cookie setup. The risk is XSS reading it. To limit that, the server stores only a hash, rotates the token on every refresh, and signs out every session if an old token is reused. The client sends one shared refresh for parallel 401s, so its own requests never look like reuse.

**The URL is the state.** Filters, search, page and page size are all in the URL, so a view survives a reload, can be shared, and works with the back button. Any filter change goes back to page 1.

**`$text` search.** It uses the required text index and stays fast, but only matches whole words (`log` doesn't find "login").

**Kept simple on purpose:** a ~60-line JWT guard instead of Passport; refetching lists after a change instead of updating the cache by hand (an edit moves the task in the sort order anyway); two extra indexes so the "mine" and "all" lists don't sort in memory.

## What I'd improve with more time

1. **Move the refresh token to an `httpOnly`, `SameSite` cookie** so page scripts can't read it, with CSRF protection on `/auth/refresh`.
2. **Client tests:** Vitest + React Testing Library for the URL-state hook, forms and refresh interceptor, plus a few Playwright runs through the main flows for each role.
3. **Better search:** partial-word matching (MongoDB Atlas Search), and a relevance-sorted mode with its own pagination.
4. **Optimistic updates** for status and priority changes, so the UI updates before the server responds.
5. **Activity log:** record who changed what and when, which a multi-tenant task tool usually needs.
6. **User and org management** (invites, role changes) instead of seeded users only.
7. **CI:** run lint, type-check, the e2e tests and the client build on every push.
