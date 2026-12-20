# Rumbo MCP server (Cloudflare Workers)

This is the separate MCP integration. The in-app assistant API is deployed independently as `rumbo-assistant-ai`. This server uses OAuth 2.1, Firebase Authentication and Firestore's REST API. It does not use OpenAI API.

## Current status

- Source and Cloudflare configuration are now in `main`; this MCP Worker has **not** been deployed. The in-app assistant is published separately.
- Worker name: `rumbo-mcp`.
- Intended origin: `https://rumbo-mcp.rummbo-app.workers.dev`.
- KV namespace binding `OAUTH_KV` is configured with the existing `RUMBO_MCP_KV` namespace.
- Firebase project ID and public Firebase web API key are configured as Worker variables. The API key is a client identifier, not an admin credential.
- The OAuth page uses Firebase's browser SDK. The password is sent directly to Firebase Authentication and is not stored by the Worker. The Firebase refresh token is retained as an OAuth grant property; KV encrypts stored values at rest.
- ChatGPT Free cannot connect to custom MCP servers. Publishing this endpoint does not make it connectable from this user's current Free plan; it remains available to compatible MCP clients and eligible ChatGPT workspaces.
- Do not deploy until OAuth, token refresh/revocation, Firestore rules, concurrency, and cross-user isolation tests pass.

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
- `get_goals` — read the authenticated user's goals.
- `create_task` — create a task; requires `mcp:write`.
- `update_task_status` — update a task's completion state; requires `mcp:write`.

All tools derive the UID from the verified OAuth grant. No tool accepts an arbitrary UID. There are no delete tools or journal access.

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
