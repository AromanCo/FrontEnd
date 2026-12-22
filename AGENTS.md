# FrontEnd contributor instructions

## Shared project memory

- Keep [development status](docs/DEVELOPMENT_STATUS.md) current. Update it when a slice is accepted, including the accepted evidence and any remaining limits.
- Follow the delivery order and product decisions in [the project master plan](docs/PROJECT_MASTER_PLAN.md).
- Use [local development and verification commands](docs/DEVELOPMENT.md) and [the Codex milestone workflow](docs/CODEX_WORKFLOW.md).

## Entry commands

- Install the locked JavaScript dependencies with `npm ci`.
- Run the app locally with `npm run dev`.
- Run `npm run typecheck`, `npm test`, and the focused browser or integration check relevant to the slice.
- For the local MVP stack, use `npm run preview:mvp:local` with the exact Backend pin and loopback configuration in `docs/DEVELOPMENT.md`.

## Review rules

- Start from the documented, clean worktree and record its full SHA before editing.
- Preserve Persian RTL, keyboard access, responsive behavior, and the established API contract. Do not silently change backend pins, release scope, auth behavior, product claims, or commerce behavior.
- Keep fixtures and disposable local data separate from real services; never expose credentials, OTPs, personal data, or database files in source control or screenshots.
- Run and report the requested focused checks. Distinguish local demo evidence from CI, production, and commercial acceptance.
- Keep changes within the approved slice. A local demo or merged code is not production authorization.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
