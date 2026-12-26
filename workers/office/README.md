# Rumbo Office — autonomous background work

This Worker turns the virtual office into a persistent, authenticated task runner. The browser is only the control panel: queued work continues after the page is closed because each Firebase user has a SQLite-backed Durable Object with a persistent alarm.

## What it does

- Authenticates every API request with a Firebase ID token and derives the owner UID from the verified token. The request body cannot choose another UID.
- Stores office tasks, outputs and activity events in a per-user Durable Object. User data is isolated by deterministic Durable Object ID.
- Runs one bounded AI task at a time through the existing Cloudflare Workers AI binding and model used by Rumbo's assistant.
- Departments: Dirección, Desarrollo, Calidad, Marketing and Estrategia. Each department has a distinct role prompt.
- Stores completed work as **ready for human review**. It does not publish content, modify the Rumbo app, edit Firestore tasks, access GitHub, send messages, deploy code or perform purchases.
- Supports pause/resume, retry now, cancellation, priority and recurring tasks (daily, every two days or weekly).
- Recovers stale running tasks after an interrupted execution and retries transient failures with backoff.

## Free-tier guardrails

- Global budget: at most 8 AI executions per UTC day across all users, with at least 15 minutes between executions. This is intentionally conservative and can be adjusted only after observing actual Workers AI usage.
- The office does not upgrade Cloudflare or Firebase plans and does not add paid API providers.
- Cloudflare Free and Workers AI quotas can still be exhausted by other Workers on the same account. If the quota is exhausted, queued work is deferred until the next UTC day.
- A task is a bounded AI-generated deliverable, not an unrestricted autonomous employee. It cannot browse the web, run repository commands or take external actions.

## API

Base URL after deployment: `https://rumbo-office.rummbo-app.workers.dev`

All API routes require `Authorization: Bearer <Firebase ID token>` and the production Rumbo origin.

- `GET /health`
- `GET /api/office` — tasks, events and pause state.
- `POST /api/office/tasks` — create a task.
- `POST /api/office/pause`
- `POST /api/office/resume`
- `POST /api/office/tasks/:id/run`
- `POST /api/office/tasks/:id/cancel`

## Owner-only access

The office is restricted to one verified Firebase email. Before the first usable deployment, add the Cloudflare Worker secret `OFFICE_ADMIN_EMAIL` with the exact email address used by the owner to sign in to Rumbo. Do not commit this value to Git. In Cloudflare Dashboard: Workers & Pages → rumbo-office → Settings → Variables and Secrets → Add secret. If this secret is missing, the API fails closed; other signed-in Rumbo users receive 403.

## Deploy

The Worker is not deployed by this PR. After review and merge, run the manual GitHub Actions workflow **Deploy Rumbo Office**. It uses the existing `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets. Wrangler will apply the SQLite Durable Object migration on first deployment.

Then verify `/health`, sign in to Rumbo, open `/oficina.html`, create a small test task and confirm that it reaches **Para revisar** after the browser is closed.

## Validation still required

- CI typecheck and dependency audit.
- First deployment and health check.
- Authenticated browser/API end-to-end test.
- Verify two Firebase accounts cannot read each other's office state.
- Verify alarms survive page closure and a Worker deployment.
- Verify Workers AI daily quota behavior and cost limits in the Cloudflare dashboard.

Do not describe the office as generally available until these checks pass.