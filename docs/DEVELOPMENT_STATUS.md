# AROMAN Development Status

## Current handoff — 2026-12-14 (Tehran)

**Release decision:** AROMAN releases remain **FROZEN**. This implementation is local preview evidence only. The reset inventory found no production deployment workflow or GitHub deployment record; external hosting, DNS, and provider consoles were not connected or independently verified. Keep CI, loopback previews, and already serving services available. A production release requires a separate owner decision.

| Review target | Path | Branch / revision |
| --- | --- | --- |
| FrontEnd implementation and docs | `FrontEnd` | `feat/home-to-saved-design` / implementation `e15cf77c2af808d37727f282852106e471d3a973`; handoff commit `bb0cc5531e28d85e09fe8f3ee3dc5e585a3c4ac7`; reset documentation base `3a59b5af1962cf4ade47769e8f896a5857092b01` |
| MVP preview Backend | `Backend` | `e69c286f6758847c08077b12ab621341ebb2a557` (detached, pinned for local preview); develop and reset-docs refs retained |

**Local acceptance:** The verified runtime used FrontEnd implementation `e15cf77c2af808d37727f282852106e471d3a973`, Backend development `4e6ca83fa8f62e27819fc02ba130a4e775e1dd7d`, and Backend `e69c286f6758847c08077b12ab621341ebb2a557` with disposable SQLite and FakeSMS. Home → Creative → name and add a real catalog note → sign in without losing the work → explicit Save → open the same concept from Account passed at 390px and 1440px. Exactly one create request was sent; the address became `/studio/creative?concept=<id>`. The Guided-to-Creative flow retained the selected note IDs, layers, and ordering. The `guide-return` suite passed at 390px and 1440px; the `visual-slice` suite passed Home → step 3 → Home → resume, Back, refresh, recommendation, handoff, and the two-guide chooser at both widths. Typecheck and lint passed. The production-only npm audit reported zero vulnerabilities.

Home and populated Creative captures were reviewed at 390×844 and 1440×900; a full mobile Account capture shows the saved design and reopen action. The layer picker remains reachable with 44px touch targets, desktop shows the note library beside composition, and the journey reported no horizontal overflow or browser errors. The sole preview is running from the primary FrontEnd and pinned Backend checkouts at `http://localhost:34193`. Exact screenshots and the archived workstation report are under `/home/mrq/Dev/Aroman-archive/2026-12-14/`. The named Round 4.1 ZIP and the `01-home-first-visit` / `06-home-resume-guide` / Studio comparison files were not present in the searched workspace. The implementation used the available `FrontEnd/design-references/figma-stage2/` captures, the recovered Home/Guide worktree, and its licensed image source ledger. No uncleared prototype photos were committed.

**Review status:** **READY FOR CHECKOUT.** Review Home → «شروع ساخت رایحه» → add a note to «آغازین» → enter a name → Save → sign in → press Save again → «طرح‌های من» → reopen the same design. The Guide entry and resume route also passed. The visual direction awaits owner review; the next slice is Catalog and product detail. No release approval is implied.

## Historical reset handoff — 2026-12-14 (Tehran)

**Release decision:** AROMAN releases are **FROZEN** while local and GitHub baselines are reconciled. This owner decision keeps CI, loopback previews, and already serving services available. No production deployment workflow or GitHub deployment record was found in the inspected repositories, so there was no confirmed production workflow to pause. GitHub Actions remains enabled for all four repositories; the confirmed active workflows are CI, local preview, private candidate and review-image checks, and offline image delivery. They are validation or preview workflows. GitHub environments and deployments were empty. No in-progress GitHub runs or AROMAN containers were observed. Apache's default site remains on `*:80`; no AROMAN vhost was listed. The loopback Docker listener on `18012` belongs to the unrelated AL-LMS local service. Both were left unchanged. External hosting, DNS, and provider consoles were not connected or independently verified; the hold is recorded but not proven as an external platform lock. Resume production release only after a separate owner decision and review of those controls.

| Repository | Active path | Active branch / SHA | Preserved primary checkout |
| --- | --- | --- | --- |
| FrontEnd | `~/Dev/Aroman/active/FrontEnd` | `docs/local-codex-reset-20261214` / documentation commit recorded in Git | `~/Dev/Aroman/FrontEnd` remains on its original `develop` checkout with untracked local screenshot artifacts. |
| Backend | `~/Dev/Aroman/active/Backend` | `docs/local-codex-reset-20261214` / documentation commit recorded in Git | `~/Dev/Aroman/Backend` remains on its original feature branch. |
| Coming Soon | `~/Dev/Aroman/coming-soon-page` | `fix/afra-bale-network-safety-20261109` / `e2e10daeabe5c3ba7b3861c649085f43cf013e97` | Untracked local visual artifacts preserved. |
| Infrastructure | `~/Dev/Aroman/local-ops` | `feat/r3a-manual-account-demo` / `3fe3baac5358c5a139fb0a5c01040255766628c3` | Existing pinned main/showcase stacks preserved; no running AROMAN containers were seen. |

GitHub `origin/develop` is FrontEnd `e4486c5a3ab040a10baec2e6c1710e3954c8c108` and Backend `4e6ca83fa8f62e27819fc02ba130a4e775e1dd7d`. The checked-in FrontEnd primary was 57 commits behind that remote ref; the Backend primary was on a separate feature branch, two commits behind its tracking ref. Clean active worktrees were created from the verified remote development refs; no existing checkout was advanced or overwritten. Coming Soon `origin/main` is `a08ff386ecbed229b7ef5c6de3491048d5df0e48`, and its `origin/develop` is `d3f0b2a256133a0fd565c0f5f51ca418be3d6d3e`. Infrastructure `origin/main` is `712bd6bba3a6a52a26ae76df5257e99d556cdcbe`; each retains its workflow-specific release ref. No branch or directory was permanently deleted and no remote Git ref was changed.

**Local preview:** FrontEnd `e4486c5a3ab040a10baec2e6c1710e3954c8c108`, Backend development `4e6ca83fa8f62e27819fc02ba130a4e775e1dd7d`, and the separate MVP preview Backend pin `e69c286f6758847c08077b12ab621341ebb2a557`. The runner is available at `http://localhost:43093` and bound to loopback; the API is loopback-only. It uses disposable SQLite and local FakeSMS. Home, Guided Studio, Creative Studio, and Catalog returned HTTP 200. `npm run typecheck` passed, and `npm run test:browser:guided` passed at 320, 390, 768, and 1440 pixels; six families and 24 API notes loaded and Guided-to-Creative transfer passed. A separate real local browser journey passed Home → Guided → Creative → FakeSMS sign-in → explicit Save → Account; four notes were read back from the disposable SQLite database, with no browser errors. This is local demo evidence, not production readiness. See `DEVELOPMENT.md` for the start command and local log.

**Open work and design evidence:** FrontEnd #106 is an open draft at `3c46477a878ac93a76f65e72a26bf9a89354edc0` for the Guide return/save flow; its worktree is `~/Dev/Aroman/.aroman-tests/guide-return/FrontEnd`. FrontEnd #103 is an open draft at `823b552f276e5f51f402bd82e6a7c04eb2d9aa67`; its worktree `~/Dev/Aroman/.aroman-tests/storefront-design-pass/FrontEnd` has one tracked, uncommitted product-detail change and is preserved. FrontEnd #86 (F9 private preview decision), #62 (showcase candidate), and Backend #25 (dependency-lock candidates) are also open drafts. Coming Soon #34 and #35 remain open drafts against `main`. FrontEnd #104/#105 and Backend #36 are merged. The local Home/Guide design at `~/Dev/Aroman/.aroman-tests/visual-slice/FrontEnd` is clean at `7a70c959b9c277188fbfa98bd7563ea6cb9cbc46`, with three commits not in current `develop`; `preview.txt` records the former port 46271 session, which is no longer running. The worktree remains intact. No Round 4.1 pack was found by name in the workspace; the existing reference material is at `~/Dev/Aroman/FrontEnd/design-references/figma-stage2/`. Use it and the recovered UI while locating the named pack.

**Current feature outcome:** Existing catalog and Studio flows run in the disposable local stack, and the explicit authenticated Save journey passed with FakeSMS and disposable SQLite. The visual redesign has not been accepted and no deployment is approved. The production release remains frozen.

**Single next task:** Review one complete Persian RTL journey from Home, through Creative Studio, to an explicitly saved design; keep the Guide as a route into the same flow. Reuse the Round 4.1 reference pack once located and the preserved visual-slice worktree. Acceptance requires a runnable local preview, mobile and desktop captures, and one passed user journey. The verified source checkout for the next implementation is `~/Dev/Aroman/active/FrontEnd` at its recorded `origin/develop` base; use `~/Dev/Aroman/active/Backend` for development and the exact e69 preview pin for the MVP runner.

The detailed checkout inventory, before/after state, archived evidence copies, workflow inventory, and recovery notes are in the machine-local report at `~/Dev/Aroman/active/RESET_REPORT.local.md`; it contains workstation-specific paths and is not committed.

## Historical M6-A14 status — 2026-10-29

**Status date:** 2026-10-29
**Evidence baseline:** Frontend `ffc9023d21cf7ea1417b9fde822cc4a2143bca49` (M6-A14 merged); Backend pin `0be24c4597bd693e70348243c26e550a20a8ad0e`. This is a repository and milestone status report, not a deployment report.

## Repository baselines

| Repository | Baseline | Branch / milestone evidence |
| --- | --- | --- |
| Frontend | `ffc9023d21cf7ea1417b9fde822cc4a2143bca49` | M6-A14, PR #37, merged to `develop`. |
| Backend | `0be24c4597bd693e70348243c26e550a20a8ad0e` | M6-A13, PR #24, merged to `develop`; pinned by Frontend. |

Earlier milestone rows below retain their original evidence baselines. M6-A10 and `LAUNCH_READINESS.md` also contain older repository pins and should be read as historical assessments, not current evidence baselines.

The commit histories show the M6-A14 and M6-A13 merge commits. The supplied M6-A15 handoff reports that all five current Frontend CI jobs passed; `.github/workflows/ci.yml` configures those jobs, but this status document does not independently verify a hosted run. CI verifies configured checks at the revision and runner used; it does not prove a private deployment, live SMS delivery, or commercial operation.

## Capability and status matrix

| Area | Status | Evidence and limits |
| --- | --- | --- |
| Persian-first RTL application | Implemented | Next.js 16, React 19, TypeScript; browser checks cover responsive RTL flows. |
| Public catalog | Implemented | Backend is authoritative; seeded/demo data is not evidence of commercial products or stock. |
| Guided Studio | Implemented | Editorial, deterministic recommendations based on catalog data. |
| Creative Studio | Implemented | Conceptual composition and saved concept journeys exist. |
| Smart Perfumer | Implemented as conceptual experience | Advice is not a formulation, physical compatibility, safety, or manufacturing certification. |
| Authentication and saved concepts | Implemented in code and tested | Frontend integrates with Backend. Current Backend default SMS provider is unconfigured and OTP delivery returns unavailable; no real SMS is active. |
| API contract and generated types | Verified in CI configuration | Pinned OpenAPI snapshot/type checks detect declared schema drift, not all runtime behavior. |
| SQLite real-stack browser journey | CI gate configured | Disposable local test database, real FastAPI/Next.js processes, FakeSMS test access. No real SMS or production DB. |
| PostgreSQL real-stack browser and transaction checks | CI gates configured | Disposable PostgreSQL 17 container and synthetic test data. Does not prove intended production role topology, capacity, or operations. |
| Backend OTP transaction safety | Completed, M6-A4B | Repository milestone history and tests. |
| Kavenegar adapter | Completed offline-only, M6-A6A/A6B | Adapter/regression coverage; not configured for real delivery. |
| PostgreSQL role isolation/hardening | Completed, M6-A7A/A7A-R1 | Disposable role/grant gates; production provisioning remains unverified. |
| PostgreSQL backup/restore rehearsal | Completed, M6-A7B | Disposable PostgreSQL rehearsal; no production backup schedule, retention, RPO/RTO, or managed-service restore established. |
| Transport-security configuration | Completed, M6-A7C | Configuration and in-process checks; no actual TLS proxy, DNS, firewall, or public-origin rehearsal. |
| Restricted exploration API | Completed, M6-A13 | Separate `aroman.exploration_api:app` allowlists five catalog GET routes; local tests do not establish firewall or deployed routing. |
| Private exploration integration | Completed, M6-A14 | Pinned Backend, disposable SQLite, compiled Next.js, Chromium catalog journey; synthetic data and loopback only, not deployment evidence. |
| Private preproduction readiness package | Proposed, M6-A15 | Decision register, readiness assessment and future acceptance gates are documentation only; no infrastructure or owner decision is authorized. |
| Signature Collection B | Proposed physical product line | Product direction is recorded; no verified finished product, manufacturer, SKU, price, or fulfillment capability. |
| Controlled Personalization C | Proposed constrained physical product line | No approved production configuration library or verified production integration. |
| Commerce | Not implemented as operational service | Cart, checkout, order, price, inventory, and payment are not demonstrated; routes are placeholders. |
| Production deployment | Unverified | Repository and CI evidence do not establish an environment or deployed service. |
| Real SMS delivery | Inactive | Provider preference and offline adapter do not establish a live integration. |

## Operational blockers

For a public environment that offers authentication or persists user data, current Backend guidance requires the following to be designed and verified for the actual target environment:

- Production SMS provider choice, integration, delivery and failure tests, abuse limits, and accountable operations owner.
- Production PostgreSQL with distinct least-privilege application and migrator roles.
- Backup retention and access controls, agreed recovery objectives, and a restore rehearsal with application validation.
- HTTPS termination, exact CORS origins, trusted proxy peers, secure cookie/CSRF behavior, and private API/database network paths.
- Secret injection, access restrictions, rotation, and incident handling.
- Deployment and migration runbook, health checks, rollback, redacted logs, monitoring, alerting, and incident response.
- Proof that FakeSMS and private test OTP access cannot be exposed by deployment.
- Rate-limit and client-address behavior tested through the intended proxy and worker topology.

For a commercial release, also resolve the relevant B/C product scope and obtain evidence for qualified production, product safety and labeling, legal eligibility, pricing, availability, fulfillment, returns, and customer support. No commercial or manufacturing readiness is established by this status report.

## Unresolved owner decisions

Repository decision records leave these questions open:

- What is the initial release scope: conceptual exploration, accounts and saved data, physical commerce, or a combination?
- Is B allowed to launch independently of C, and what is the release sequence?
- Is real SMS authentication required for the first public release, and which provider and operator will be approved?
- What target hosting, domains, proxy, database service, secret management, and operational owners will be used?
- Which qualified parties will approve product safety, labeling, production configurations, product claims, and withdrawal of stale options?
- What evidence and owner approvals are required before commercial transactions are enabled?

These decisions should be recorded before dependent infrastructure or commerce work is authorized. No provider, cost, launch date, supplier, or manufacturing capability is inferred here.

## Proposed next milestone

**M6-A15 — Private Preproduction Readiness Gates (documentation proposal).** Review [the readiness assessment](M6_A15_PREPRODUCTION_READINESS.md), [owner decision register](M6_A15_OWNER_DECISION_REGISTER.md), and [acceptance gates](M6_A15_ACCEPTANCE_GATES.md). The owner and architect must resolve applicable M6-A10 decisions and approve a scoped implementation proposal before any environment work. This milestone does not authorize provisioning, provider selection, SMS, public exposure, or commerce.

See [Project Master Plan](PROJECT_MASTER_PLAN.md) for dependencies and [Codex Workflow](CODEX_WORKFLOW.md) for milestone execution.
