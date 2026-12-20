# Rumbo MCP server (Cloudflare Workers)

This is the separate ChatGPT/MCP integration. The in-app AI assistant is implemented independently in `workers/assistant-ai/`. It uses OAuth 2.1, Firebase Authentication and Firestore's REST API. It does not use OpenAI API and has no model-token cost.

## Important status

- Source scaffold only; not deployed.
- Replace the placeholder Worker hostname in `resourceMetadata` in `src/index.ts` after Cloudflare assigns the `workers.dev` subdomain.
- Create a KV namespace and set its ID in `wrangler.toml`.
- Set the Firebase web API key as a Worker variable (it is a Firebase client identifier, not an admin secret).
- The OAuth page signs in through Firebase's official browser SDK. The password is not sent to or stored by the Worker; the Worker receives and verifies a Firebase ID token and stores the refresh token only inside the OAuth provider's encrypted grant props.
- ChatGPT custom MCP connection is not available on the current Free account. This server can be tested with a compatible MCP client, but cannot be connected to ChatGPT Free.
- Do not deploy until the OAuth flow, token refresh, Firestore rules, concurrency behavior, and cross-user isolation tests pass.

## Setup

The dependency set pins MCP SDK 2.4.0 to match the current Agents SDK peer requirement.

1. Install Node.js 24+.
2. Run `npm install`.
3. Create a Cloudflare Workers KV namespace and replace `REPLACE_WITH_KV_NAMESPACE_ID`.
4. Replace `REPLACE_WITH_FIREBASE_WEB_API_KEY` with the Firebase web API key from the existing client config.
5. Set the real Worker HTTPS origin in the `resourceMetadata` block in `src/index.ts` (format: `https://rumbo-mcp.<your-workers-subdomain>.workers.dev/mcp`).
6. Run `npm run typecheck` and `npm run dev`.
7. Use MCP Inspector locally. Do not deploy until the checklist below is green.

## Tools

- `list_tasks` (read)
- `get_goals` (read)
- `create_task` (write; requires `mcp:write`)
- `update_task_status` (write; requires `mcp:write`)

## Required hardening before production

- Enforce `mcp:write` inside the request handler for every write tool (the provider advertises scopes but does not automatically enforce each tool's scope).
- Add rate limits per authenticated UID and per OAuth client.
- Ensure token revocation and account deletion revoke the MCP grant.
- Verify Firebase App Check strategy and Firestore Security Rules.
- Add request size caps and structured error handling.
- Add tests proving UID cannot be overridden by tool arguments and one user's token cannot read or write another user's documents.
- Add optimistic concurrency tests for Firestore updateTime preconditions.
- Run dependency audit and lock exact dependency versions.
- Do not log tokens, passwords, user data or complete tool arguments.

The current implementation is a reviewable starting point, not a production-certified deployment.
