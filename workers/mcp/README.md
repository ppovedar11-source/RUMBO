# Rumbo MCP server (Cloudflare Workers)

This is the separate MCP integration. The in-app assistant API is deployed independently as `rumbo-assistant-ai`. This server uses OAuth 2.1, Firebase Authentication and Firestore's REST API. It does not use OpenAI API.

## Current status

- Source and Cloudflare configuration are in `main`. The MCP Worker `rumbo-mcp` was deployed to Cloudflare on 2026-12-25. This confirms deployment only; it does **not** certify OAuth end-to-end behavior, account isolation, Firestore rules, or production readiness. The in-app assistant is published separately.
- Worker name: `rumbo-mcp`.
- Worker origin: `https://rumbo-mcp.rummbo-app.workers.dev`.
- KV namespace binding `OAUTH_KV` is configured with the existing `RUMBO_MCP_KV` namespace.
- Firebase project ID and public Firebase web API key are configured as Worker variables. The API key is a client identifier, not an admin credential.
- The OAuth page uses Firebase's browser SDK. The password is sent directly to Firebase Authentication and is not stored by the Worker. The Firebase refresh token is retained as an OAuth grant property; KV encrypts stored values at rest.
- ChatGPT Free cannot connect to custom MCP servers. Publishing this endpoint does not make it connectable from this user's current Free plan; it remains available to compatible MCP clients and eligible ChatGPT workspaces.
- Treat the current deployment as an integration/test target only. Do not announce general availability or rely on it for real user data until OAuth, token refresh/revocation, Firestore rules, concurrency, and cross-user isolation tests pass.

## Local validation

Requires Node.js 24+.

```sh
npm install
npm run typecheck
npm run dev
```

Use MCP Inspector against the local development server. Do not use production Firebase accounts for destructive or write tests.

## Available tools

- `list_tasks` — read the authenticated user's tasks.
- `get_today` — read the agenda for a specific day (defaults to today).
- `list_calendar_events` — read dated agenda items over a date range.
- `get_goals` — read the authenticated user's goals.
- `create_task` — create a task; requires `mcp:write`.
- `create_calendar_event` — create a dated/time-based agenda item using Rumbo's existing task schema; requires `mcp:write`.
- `update_task_status` — update a task's completion state; requires `mcp:write`.
- `update_task` — edit task title, date, time or reminder; requires `mcp:write`.
- `delete_task` — delete a task; requires `mcp:write` and should only be called on explicit user request.

All tools derive the UID from the verified OAuth grant. No tool accepts an arbitrary UID. The only deletion tool removes an individual task on explicit user request; there is no account deletion or journal access.

## Remaining production hardening

- Add a production-grade rate limit per authenticated UID and OAuth client (KV is eventually consistent and is not sufficient as the sole security boundary).
- Provide an explicit user-facing way to revoke grants, and revoke them on account deletion where feasible.
- Verify Firebase App Check strategy and re-test the active Firestore Security Rules against two real test accounts.
- Test OAuth discovery, PKCE, consent denial/approval, refresh rotation, replay rejection and grant revocation with an MCP client.
- Test that a token from one account cannot read or write another account's documents.
- Test concurrent writes and Firestore `updateTime` preconditions.
- Keep dependency audit and exact lockfile/version pinning in CI.
- Do not log tokens, passwords, user data or complete tool arguments.

This is a reviewable starting point, not a production-certified deployment.


## Agenda model and limitations

Rumbo's current agenda is backed by the per-user Firestore document `users/{uid}/data/tasks`; it does not yet have a separate calendar-event collection. Calendar tools therefore create and edit the same task records shown in the Agenda tab. The schema used by the app is `{ id, t, date, time, reminder, done }`. This keeps the integration compatible with the live UI and avoids inventing a parallel event store. A later product change can introduce independent event types and migrate this API without changing OAuth identity isolation.

## Release gate

The initial Worker deployment exists, but this is not a production release. Do not advertise general ChatGPT availability until all of the following are completed:

1. CI passes for dependency audit, Wrangler types and TypeScript.
2. Run MCP Inspector end-to-end tests for OAuth discovery, PKCE, consent allow/deny, refresh and revocation.
3. Verify Firestore rules and test two real test accounts for cross-account read/write isolation.
4. Exercise task create, edit, completion, delete, date/time boundaries and concurrent updates.
5. Confirm the Cloudflare KV binding and Worker variables in the target account.
6. Verify the deployed public OAuth metadata and MCP endpoint.
7. Connect using an eligible ChatGPT workspace or another compatible MCP client. ChatGPT Free currently cannot add arbitrary custom MCP servers.
