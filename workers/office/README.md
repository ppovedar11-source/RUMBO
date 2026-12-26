# Rumbo Office — autonomous background work

This Worker turns the virtual office into a persistent, authenticated task runner. The browser is only the control panel: queued work continues after the page is closed because each Firebase user has a SQLite-backed Durable Object with a persistent alarm.

## What it does

- Authenticates every API request with a Firebase ID token and derives the owner UID from the verified token. The request body cannot choose another UID.
- Stores office tasks, outputs and activity events in a per-user Durable Object. User data is isolated by deterministic Durable Object ID.
- Runs one bounded AI task at a time through the existing Cloudflare Workers AI binding and model used by Rumbo's assistant.
- Departments: Dirección, Desarrollo, Calidad, Marketing and Estrategia. Each department has a distinct role prompt.
- Stores completed work as **ready for human review**. It does not publish content, modify the Rumbo app, edit Firestore tasks, access GitHub, send messages, deploy code or perform purchases.
- Supports pause/resume, retry now, cancellation, priority and recurring tasks (daily, every two days or weekly).
- Allows explicit human approval of one-off deliverables. Approved tasks leave the active-task quota; their output remains visible.
- Schedules a recovery alarm before calling the external AI provider, recovers stale running tasks after an interrupted execution and retries transient failures with backoff.
- Keeps the minimum execution interval across UTC day boundaries.

## Usage guardrails

- Global budget: at most 8 AI executions per UTC day across all users, with at least 15 minutes between executions. This is an application-level throttle, not a hard billing cap or a guarantee of zero cost. Workers AI usage is shared with the Cloudflare account and must be monitored in its dashboard.
- The office does not upgrade Cloudflare or Firebase plans and does not add paid API providers. If the Cloudflare account is on a paid plan, usage beyond included quotas may still be billable; configure account spending limits and review usage before enabling the Worker.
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
- `POST /api/office/tasks/:id/approve` — mark a one-off deliverable as reviewed and completed.

## Owner-only access

The office is restricted to one verified Firebase email. Before deployment, add a GitHub Actions repository secret named `OFFICE_ADMIN_EMAIL` with the exact verified email used by the owner to sign in to Rumbo. The manual deploy workflow copies it to the Cloudflare Worker secret. Do not commit this value to Git. If this secret is missing, the API fails closed; other signed-in Rumbo users receive 403.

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
- Verify approval, retry and cancellation state transitions in an authenticated test environment.
- Recurring tasks currently retain only the latest output; add durable run history and an unread-deliverable policy before relying on recurring tasks for important work.

Do not describe the office as generally available until these checks pass.