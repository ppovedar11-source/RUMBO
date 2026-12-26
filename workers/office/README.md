# Rumbo Office — autonomous background work

This Worker runs authenticated, persistent office tasks. The browser is the control panel; queued work continues after the page is closed because each Firebase user has a SQLite-backed Durable Object with a persistent alarm.

## What it does

- Authenticates every API request with a Firebase ID token and derives the owner UID from the verified token. The request body cannot choose another UID.
- Restricts the office to the verified owner email configured as the Worker secret `OFFICE_ADMIN_EMAIL`.
- Stores office tasks, outputs and activity events in a per-user Durable Object. User data is isolated by deterministic Durable Object ID.
- Runs one bounded AI task at a time through the existing Cloudflare Workers AI binding and configured model.
- Provides six departments: Dirección, Desarrollo, Calidad, Marketing, Estrategia and Atención.
- Stores each result as **ready for human review**. A task is not treated as approved merely because the model returned text.
- Allows pause/resume, retry, cancellation, priority and recurring tasks (daily, every two days or weekly).
- Shares only explicitly approved deliverables as bounded context for later tasks.
- Exposes internal AI usage in the authenticated snapshot: executions used today, remaining internal allowance, next eligible execution time and the minimum interval.
- Recovers stale running tasks after an interrupted execution and retries transient failures with bounded backoff.

## Development delivery boundary

The Development agent may prepare a one-file unified diff using the bounded public application context supplied to it. Only an explicitly approved Development deliverable is eligible for the scheduled GitHub bridge.

The bridge verifies a GitHub Actions OIDC identity and forwards the exact approved diff to the isolated code sandbox. The sandbox accepts only existing regular files in `docs/` or `office-web/` with the allowlisted text extensions, checks the patch, runs the configured product and syntax tests, and may open a **draft pull request**. It does not merge a PR or deploy production. A human must review the diff and CI before publication.

A model response without one exact, applicable, permitted diff remains a written recommendation. It is not represented as a code change.

## Usage guardrails

- Application-level office budget: at most 8 AI executions per UTC day across all users of the office, with at least 15 minutes between executions.
- This is an application-level throttle, **not a hard billing cap or a guarantee of zero cost**. It does not measure usage from other Workers on the Cloudflare account. Monitor Workers AI usage and the account plan in Cloudflare.
- The office does not upgrade Cloudflare or Firebase plans or add paid API providers. If the account is on a paid plan, usage beyond included quotas may still be billable; configure account spending limits before enabling the Worker.
- If the office allowance or provider quota is exhausted, queued work is deferred rather than sent to a paid fallback.
- Each result is bounded; the office is not an unrestricted autonomous employee and cannot browse the web, run arbitrary repository commands or take external actions.

## API

Base URL after deployment: `https://rumbo-office.rummbo-app.workers.dev`

Authenticated API routes require `Authorization: Bearer <Firebase ID token>` and the configured office origin.

- `GET /health`
- `GET /api/office` — tasks, events, deliveries, pause state and AI usage.
- `POST /api/office/tasks` — create a task.
- `POST /api/office/pause`
- `POST /api/office/resume`
- `POST /api/office/tasks/:id/run`
- `POST /api/office/tasks/:id/cancel`
- `POST /api/office/tasks/:id/approve`
- `GET /api/office/deliveries/:id` — read a deliverable.

The private GitHub bridge endpoint is protected by GitHub OIDC claims for this repository, workflow, branch, event and audience. It is not a public user API.

## Owner-only access

The Worker requires the repository secret `OFFICE_ADMIN_EMAIL` to contain the exact verified owner email. The deploy workflow copies it to the Cloudflare Worker secret. Do not commit this value to Git. If the secret is missing, the API fails closed; other signed-in Firebase users receive 403.

## Deploy

The Worker and the independent office frontend are deployed by the manual GitHub Actions workflow **Deploy Rumbo Office** or its configured main-branch trigger. It uses the existing Cloudflare repository secrets. Wrangler applies the SQLite Durable Object migration on deployment.

## Validation still required

- Authenticated browser/API end-to-end test with the real owner account.
- Verify two Firebase accounts cannot read each other's office state.
- Verify alarms survive page closure and a Worker deployment.
- Execute one approved Development deliverable through the real OIDC bridge, code sandbox and draft PR path.
- Verify approval, retry, cancellation and recurring task transitions against an isolated authenticated environment.
- Verify Workers AI daily quota behavior and actual account costs in the Cloudflare dashboard.
- Validate the interface on real mobile devices and browsers.

CI, local fixtures and unauthenticated production health checks do not replace these live checks. Do not describe the office as fully operational until the required end-to-end checks pass.
