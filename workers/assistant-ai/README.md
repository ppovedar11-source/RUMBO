# Rumbo Assistant AI Worker

Separate, read-only AI API for the in-app Rumbo assistant. This Worker is intentionally independent from the MCP connector.

## Current deployment

- Worker: `rumbo-assistant-ai`
- URL: `https://rumbo-assistant-ai.rummbo-app.workers.dev`
- Endpoint: `POST /api/assistant`
- Allowed browser origin: `https://rummbo.web.app`
- AI binding: Cloudflare Workers AI, model `@cf/zai-org/glm-4.7-flash`
- The in-app page is published at `https://rummbo.web.app/assistant.html`; the main Rumbo app includes an «Asistente» shortcut.

The deployed Worker is a self-contained JavaScript module uploaded through the Cloudflare API. Keep its behavior aligned with `src/index.ts` when changing the source.

## What it does

- Accepts only HTTPS POST requests from the Rumbo production origin.
- Verifies Firebase Authentication ID tokens using Google's Secure Token public keys.
- Reads only the authenticated user's Firestore `tasks` and `goals` documents, using that user's ID token (Firestore Rules still apply).
- Sends a compact subset of task/goal context plus the user's prompt to Cloudflare Workers AI.
- Disables GLM-4.7-Flash reasoning output so the user receives the answer rather than internal reasoning.
- Does not expose write tools and never changes Firestore data.
- Does not send the journal, habits, focus sessions, or wheel-of-life data to the model.
- Limits request body and prompt size; returns generic errors without logging prompts or tokens.

## Cost

Cloudflare Workers AI Free allocation is 10,000 Neurons per day. On Workers Free, requests beyond the free allocation fail rather than being billed. Do not upgrade this account to Workers Paid if the project must remain at 0 €. On Workers Paid, usage above the free allocation is billed.

Source: https://developers.cloudflare.com/workers-ai/platform/pricing/

The Worker also uses the Cloudflare Workers Free plan (100,000 requests/day) and Firebase Spark quotas. Keep both plans on their free tiers.

## Local validation

Requires Node.js 24+.

```sh
npm install
npm run typecheck
npm run dev
```

The feature branch CI validates JavaScript syntax, Wrangler types and TypeScript types. A live authenticated end-to-end request against the production Firebase account is still pending.

No OpenAI API key or paid AI subscription is used. The Workers AI binding is configured in `wrangler.toml`.
