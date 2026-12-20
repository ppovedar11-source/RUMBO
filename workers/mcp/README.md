# Rumbo MCP server (Cloudflare Workers)

This is the separate MCP integration. The in-app assistant API is deployed independently as `rumbo-assistant-ai`. This server uses OAuth 2.1, Firebase Authentication and Firestore's REST API. It does not use OpenAI API.

## Current status

- Source and Cloudflare configuration are prepared in `feat/zero-cost-assistant-mcp`; this MCP Worker has **not** been deployed.
- Worker name: `rumbo-mcp`.
- Intended origin: `https://rumbo-mcp.rummbo-app.workers.dev`.
- KV namespace binding `OAUTH_KV` is configured with the existing `RUMBO_MCP_KV` namespace.
- Firebase project ID and public Firebase web API key are configured as Worker variables. The API key is a client identifier, not an admin credential.
- The OAuth page uses Firebase's browser SDK. The password is sent directly to Firebase Authentication and is not stored by the Worker. The Firebase refresh token is retained as an OAuth grant property; KV encrypts stored values at rest.
- ChatGPT Free cannot connect to custom MCP servers. The endpoint is intended for compatible MCP clients until the account has access to custom MCP connections.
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

- Add rate limits per authenticated UID and OAuth client.
- Ensure token revocation and account deletion revoke the MCP grant.
- Verify Firebase App Check strategy and active Firestore Security Rules.
- Add request size caps and structured error handling across OAuth and MCP routes.
- Test that a token from one account cannot read or write another account's documents.
- Test concurrent writes and Firestore `updateTime` preconditions.
- Run a dependency audit and lock exact dependency versions.
- Do not log tokens, passwords, user data or complete tool arguments.

This is a reviewable starting point, not a production-certified deployment.
