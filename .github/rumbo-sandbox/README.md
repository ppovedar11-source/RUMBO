# Rumbo isolated development sandbox

This workflow runs on GitHub-hosted ephemeral runners. It has read-only repository permission, no persisted checkout credentials, no deployment credentials, no cloud secrets, no package installation and no arbitrary model-selected commands.

## Usage

Encode a unified diff as base64 and dispatch the workflow on main. Empty input runs a wiring self-test. A supplied patch may edit up to five existing files in docs/ or office-web/; hidden paths, configuration formats, binary patches, file creation/deletion and renames are rejected. Fixed checks run after applying the patch. Download the diff artifact for human review.

The sandbox is an execution boundary, not a fully autonomous agent. It does not generate patches, push branches, open pull requests, merge or deploy. A separate privileged promotion mechanism must only consume verified results and require review. Do not pass credentials or private data in patch input. GitHub public runners are used; no additional service is purchased.
