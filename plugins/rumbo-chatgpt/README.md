# Rumbo ChatGPT plugin package (draft)

This folder is the source package for a future public ChatGPT/Codex directory submission.

## Included

- `plugin.json`: plugin identity, listing draft, and reviewer test cases.
- `mcp.json`: OAuth/CIMD connection to the Rumbo MCP endpoint.
- `skills/rumbo-planner/SKILL.md`: workflow guidance for safe task and agenda operations.
- `assets/rumbo-icon.svg`: Rumbo icon.

## Not ready to submit

The endpoint is not deployed yet. Before uploading this package to the OpenAI Plugins portal:

1. Deploy and end-to-end test the MCP server.
2. Run all five positive and three negative test cases using a dedicated sample Rumbo account.
3. Record and host a demonstration video.
4. Publish and add the real support, privacy-policy, and terms-of-service URLs to `plugin.json`.
5. Complete individual or business identity verification in OpenAI Platform.
6. Verify the MCP hostname in the submission portal and complete the automated scan.
7. Enter reviewer credentials privately in the portal; never put them in this package or source control.

The MCP URL and OAuth endpoints are fixed to the planned production hostname. Do not submit while the Worker is unavailable.
