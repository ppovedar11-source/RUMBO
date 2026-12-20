# Rumbo Assistant AI Worker

Separate API for the in-app Rumbo assistant. This Worker is intentionally independent from the MCP connector.

## What it does

- Accepts only HTTPS POST requests from `https://rummbo.web.app`.
- Verifies Firebase Authentication ID tokens using Google's Secure Token public keys.
- Reads only the authenticated user's Firestore `tasks` and `goals` documents, using that user's ID token (Firestore Rules still apply).
- Sends a compact subset of task/goal context plus the user's prompt to Cloudflare Workers AI.
- Uses `@cf/zai-org/glm-4.7-flash`, a multilingual model suitable for Spanish.
- Does not expose write tools and never changes Firestore data.
- Does not send the journal, habits, focus sessions, or wheel-of-life data to the model.
- Limits request body and prompt size; returns generic errors without logging prompts or tokens.

## Cost

Cloudflare Workers AI Free allocation is 10,000 Neurons per day. On Workers Free, requests beyond the free allocation fail rather than being billed. Do not upgrade this account to Workers Paid if the project must remain at 0 €. On Workers Paid, usage above the free allocation is billed.

Source: https://developers.cloudflare.com/workers-ai/platform/pricing/

The Worker also uses the Cloudflare Workers Free plan (100,000 requests/day) and Firebase Spark quotas. Keep both plans on their free tiers.

## Deploy

1. Install Node.js 24+.
2. Run `npm install`.
3. Log in to Cloudflare with `npx wrangler login`.
4. Check the Cloudflare account is on Workers Free.
5. Run `npm run typecheck`.
6. Test locally with `npm run dev`.
7. Deploy with `npm run deploy` only after verifying Firebase rules and CORS.
8. The default Worker URL will follow `https://rumbo-assistant-ai.<your-workers-subdomain>.workers.dev`.
9. Update `AI_ENDPOINT` in `docs/assistant.html` to `https://rumbo-assistant-ai.<your-workers-subdomain>.workers.dev/api/assistant`.

No API key or paid AI subscription is required. The Workers AI binding is configured in `wrangler.toml`.
