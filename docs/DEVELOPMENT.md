# Local development

## Current Home-to-saved-design review preview — 2026-12-14

The review checkout is `~/Dev/Aroman/active/worktrees/home-to-saved-design/FrontEnd`, branch `feat/home-to-saved-design`, implementation revision `e15cf77c2af808d37727f282852106e471d3a973`. The MVP runner must use Backend `e69c286f6758847c08077b12ab621341ebb2a557` from `~/Dev/Aroman/.aroman-tests/guide-return/Backend` and the installed interpreter at `~/Dev/Aroman/Backend/.venv/bin/python`. Keep that preview pin separate from the Backend development checkout.

Start the disposable local preview with:

```bash
AROMAN_ROOT="$HOME/Dev/Aroman"
AROMAN_FRONTEND="$AROMAN_ROOT/active/worktrees/home-to-saved-design/FrontEnd"
cd "$AROMAN_FRONTEND"
AROMAN_TEST_BACKEND_DIR="$AROMAN_ROOT/.aroman-tests/guide-return/Backend" \
AROMAN_TEST_PYTHON="$AROMAN_ROOT/Backend/.venv/bin/python" \
npm run preview:mvp:local
```

Open the loopback URL printed by the runner. It starts FastAPI and Next.js with disposable SQLite and private local FakeSMS. The currently verified instance is `http://localhost:40587`; it stays available until Ctrl+C. Start command with the workstation log path, OTP socket handling, and screenshot evidence are in `active/HOME_TO_SAVED_DESIGN.local.md` outside this shared checkout.

The focused direct journey can run against that live preview by setting `FRONTEND_ORIGIN`, `AROMAN_BROWSER_API_BASE_URL`, `AROMAN_TEST_OTP_SOCKET`, `AROMAN_TEST_DB_MODE=sqlite`, and `AROMAN_CAPTURE_DIR`, then running `npm run test:browser:home-to-saved-design`. `npm run test:browser:guide-return` and `npm run test:browser:visual-slice` start their own disposable runner instances with the same Backend pin and Python. On the recorded implementation revision, direct Home→save→Account reopen passed at 390px and 1440px with one create request; both Guided browser suites passed at 390px and 1440px. `npm run typecheck`, `npm run lint`, and `npm audit --omit=dev --audit-level=critical` passed. This is local demo evidence and does not lift the release hold.

## Previous verified AROMAN reset preview — 2026-12-14

The active development checkout is `~/Dev/Aroman/active/FrontEnd`, based on
FrontEnd `origin/develop` `e4486c5a3ab040a10baec2e6c1710e3954c8c108`. Its
Backend development checkout is `~/Dev/Aroman/active/Backend` at
`4e6ca83fa8f62e27819fc02ba130a4e775e1dd7d`. The interactive MVP preview
requires the separate Backend pin
`e69c286f6758847c08077b12ab621341ebb2a557` in
`~/Dev/Aroman/.aroman-tests/guide-return/Backend`; do not advance that checkout
to the development ref while using this runner.

Start the preview from any terminal with this command. It binds the app and API
to loopback, uses a disposable SQLite database and local FakeSMS, prints the
actual URL and OTP socket, and stays available until Ctrl+C. The currently
verified instance is at `http://localhost:43093`. Its log is
`~/Dev/Aroman/active/preview.log`.

```bash
cd /home/mrq/Dev/Aroman/active/FrontEnd && \
AROMAN_TEST_BACKEND_DIR=/home/mrq/Dev/Aroman/.aroman-tests/guide-return/Backend \
AROMAN_TEST_PYTHON=/home/mrq/Dev/Aroman/Backend/.venv/bin/python \
npm run preview:mvp:local 2>&1 | tee -a /home/mrq/Dev/Aroman/active/preview.log
```

Verification on this baseline: `npm run typecheck` passed; `npm run
test:browser:guided` passed at 320, 390, 768, and 1440 pixels. Home, Guided,
Creative, and Catalog returned HTTP 200; six families and 24 API notes loaded.
A separate real local browser journey used FakeSMS to sign in, explicitly save
the Guided recommendation in Creative Studio, and read it back from the account
using disposable SQLite. This local preview is demo evidence only and does not
authorize or verify a release.

## Full local reference-catalog preview

This isolated preview starts from a new, disposable SQLite database. It runs
migrations, prepares the existing six families and 24 notes, then loads only
the three reference fragrances (three products and five variants). It does not
run the general demo seed or enable cart/checkout.

The loader comes from Backend PR #35 at
`b77af2bd1474484df4ab22845e109c455e53de9e`. The preview uses Backend
`d2d026ab01da57b7d18a7fcc2e640edb629d481e`, which adds the explicit taxonomy
preparation step. FrontEnd PR #104 and Backend PR #35 have since merged to
`develop` (FrontEnd `90cf7bd62104479a9ac978a17aafc7e6aa5af2a8`; Backend
`d2d026ab01da57b7d18a7fcc2e640edb629d481e`). The commands below preserve the
original review-pin setup for reproducibility; the reset preview above is the
reset-baseline launch path at that time; the Home-to-saved-design preview above
is the current review launch path. This starts from fresh clones and creates
detached worktrees at the recorded PR heads:

```bash
PREVIEW_ROOT="$HOME/Dev/Aroman/.aroman-tests/reference-catalog-preview"
mkdir -p "$PREVIEW_ROOT/repos"
git clone --no-checkout https://github.com/AromanCo/FrontEnd.git "$PREVIEW_ROOT/repos/FrontEnd"
git -C "$PREVIEW_ROOT/repos/FrontEnd" fetch --no-tags origin refs/pull/104/head:refs/remotes/origin/pr/104
git clone --no-checkout https://github.com/AromanCo/Backend.git "$PREVIEW_ROOT/repos/Backend"
git -C "$PREVIEW_ROOT/repos/Backend" fetch --no-tags origin refs/pull/35/head:refs/remotes/origin/pr/35

FRONTEND_REF=refs/remotes/origin/pr/104
BACKEND_REF=refs/remotes/origin/pr/35
test "$(git -C "$PREVIEW_ROOT/repos/Backend" rev-parse "$BACKEND_REF")" = d2d026ab01da57b7d18a7fcc2e640edb629d481e
git -C "$PREVIEW_ROOT/repos/Backend" merge-base --is-ancestor b77af2bd1474484df4ab22845e109c455e53de9e "$BACKEND_REF"
git -C "$PREVIEW_ROOT/repos/FrontEnd" worktree add --detach "$PREVIEW_ROOT/FrontEnd" "$FRONTEND_REF"
git -C "$PREVIEW_ROOT/repos/Backend" worktree add --detach "$PREVIEW_ROOT/Backend" "$BACKEND_REF"
test "$(git -C "$PREVIEW_ROOT/Backend" rev-parse HEAD)" = d2d026ab01da57b7d18a7fcc2e640edb629d481e
```

After both PRs merge, stop the preview. In the repositories cloned above,
fetch `develop` in both repositories. Use the current Frontend `develop` for
the Frontend worktree, and first verify that the exact Backend preview commit
is contained in Backend `develop`; then create its worktree at that pinned
commit:

```bash
MERGED_ROOT="$PREVIEW_ROOT/merged"
mkdir -p "$MERGED_ROOT"
git -C "$PREVIEW_ROOT/repos/FrontEnd" fetch --no-tags origin refs/heads/develop:refs/remotes/origin/develop
git -C "$PREVIEW_ROOT/repos/Backend" fetch --no-tags origin refs/heads/develop:refs/remotes/origin/develop
FRONTEND_REF=refs/remotes/origin/develop
git -C "$PREVIEW_ROOT/repos/FrontEnd" worktree add --detach "$MERGED_ROOT/FrontEnd" "$FRONTEND_REF"
BACKEND_DEVELOP_REF=refs/remotes/origin/develop
BACKEND_PREVIEW_SHA=d2d026ab01da57b7d18a7fcc2e640edb629d481e
git -C "$PREVIEW_ROOT/repos/Backend" merge-base --is-ancestor "$BACKEND_PREVIEW_SHA" "$BACKEND_DEVELOP_REF"
git -C "$PREVIEW_ROOT/repos/Backend" worktree add --detach "$MERGED_ROOT/Backend" "$BACKEND_PREVIEW_SHA"
test "$(git -C "$MERGED_ROOT/Backend" rev-parse HEAD)" = "$BACKEND_PREVIEW_SHA"
PREVIEW_ROOT="$MERGED_ROOT"
```

The original review setup checked that Backend PR #35's exact commit was
preserved in `develop`; that check passed when PR #35 merged. The original
review preview used FrontEnd PR #104 and the exact Backend preview revision
above; the earlier design draft PR #103 was not part of it. Requires Python
3.12.
Prepare dependencies in the worktrees:

```bash
(cd "$PREVIEW_ROOT/Backend" && python3.12 -m venv .venv && .venv/bin/pip install -e '.[dev]')
(cd "$PREVIEW_ROOT/FrontEnd" && npm ci)
```

The launcher starts the API with the Backend worktree as its working
directory, as required for Alembic to find `alembic.ini`. If starting the API
manually, use that Backend directory as `cwd`, not the FrontEnd directory.
Then, from FrontEnd:

```bash
AROMAN_TEST_BACKEND_DIR="$PWD/../Backend" \
AROMAN_TEST_PYTHON="$PWD/../Backend/.venv/bin/python" \
npm run preview:reference:local
```

Open the printed `AROMAN reference preview` URL. API and FrontEnd bind to
loopback. The runner prints the private FakeSMS Unix socket; after requesting
an OTP in the login dialog, retrieve the local test code with:

```bash
python3 -c 'import socket,sys; s=socket.socket(socket.AF_UNIX); s.connect(sys.argv[1]); s.sendall((sys.argv[2]+"\n").encode()); print(s.makefile().readline().strip())' "$otp_socket" +989121234567
```

Stop with Ctrl+C; the runner stops both services and removes its temporary DB.
The account journey can be checked against the running preview in another
terminal using its printed values:

```bash
FRONTEND_ORIGIN="$frontend_origin" \
AROMAN_BROWSER_API_BASE_URL="$api_origin/api/v1" \
AROMAN_TEST_OTP_SOCKET="$otp_socket" \
AROMAN_TEST_DB_MODE=sqlite npm run test:browser:reference-preview
```

That targeted journey checks the reference catalog, woody filter, detail
return preserving the filter, Guided-to-Creative concept save, FakeSMS login,
account reopen, and persisted Creative edit. It does not exercise cart/orders;
use the separate full local checkout preview below for that flow. Real SMS and
payment providers remain release decisions.

## Interactive MVP preview

Use separate FrontEnd and Backend checkouts. The launcher expects Backend
`e69c286f6758847c08077b12ab621341ebb2a557`, Python 3.12, and the installed
FrontEnd npm dependencies. From FrontEnd, with Backend in the adjacent directory:

```bash
AROMAN_TEST_BACKEND_DIR="$PWD/../Backend" \
AROMAN_TEST_PYTHON="$PWD/../Backend/.venv/bin/python" \
npm run preview:mvp:local
```

Open the printed `AROMAN MVP` URL on the same machine. The catalog, Guided,
Creative, Smart Perfumer and accounts use the real applications with six
fictional products and a fresh SQLite database. The services bind to loopback.
The launcher does not require Docker. Ctrl+C stops the services and removes
demo data.

For login, request a code from the UI with a fictional mobile number such as
`09990000001`, then use a second terminal on the same machine. Set
`otp_socket` to the printed `Local FakeSMS socket` path:

```bash
python3 -c 'import socket,sys; s=socket.socket(socket.AF_UNIX); s.connect(sys.argv[1]); s.sendall((sys.argv[2]+"\n").encode()); print(s.makefile().readline().strip())' "$otp_socket" +989990000001
```

Use the returned code in the login form. FakeSMS is local test tooling.

For the full local checkout and demo orders, use Backend
`a61be566e04f0a8c06e59486b4370a7a4dafce15` in the adjacent `Backend`
worktree. This exact revision contains Backend develop merge `3797242`, the
checkout API, catalog preparation, and the guarded fixed-code option needed by
the fresh local seed. In the separate Backend worktree,
check out that revision and install its runtime dependencies; install the
FrontEnd dependencies in the separate FrontEnd worktree:

```bash
git -C "$PWD/../Backend" switch --detach a61be566e04f0a8c06e59486b4370a7a4dafce15
(cd "$PWD/../Backend" && python3.12 -m venv .venv && .venv/bin/pip install -e '.[dev]')
npm ci
```

From FrontEnd, start the preview with:

```bash
AROMAN_TEST_BACKEND_DIR="$PWD/../Backend" \
AROMAN_TEST_PYTHON="$PWD/../Backend/.venv/bin/python" \
npm run preview:checkout:local
```

The runner verifies the Backend SHA, creates a fresh disposable SQLite catalog
and order store, and binds both services to loopback. It prints the local
Frontend URL and API URL; open the Frontend URL on this machine. Do not set
`AROMAN_DEMO_CHECKOUT_DIR` for this disposable run. To sign in, request a code
for a valid fictional test mobile from the login form and enter `827115`
manually in the code field. The challenge and verification use the normal OTP
flow; the API does not return the code. After sign-in, the account should remain
open after a refresh. Add a fictional demo product to the cart, review the
server-calculated total in IRR, and continue to checkout. The fixed displayed
card is test fixture information only; confirm simulated payment with the
button, and do not enter card data, CVV, or a payment code. The resulting paid
order appears in account order history after refresh. The three reference
fragrances are showcase products and have no demo prices. Stop with Ctrl+C to
remove the disposable data.

Run the focused real-stack checkout journey against a fresh disposable SQLite
database with:

```bash
npm run test:browser:demo-checkout
```

This verifies the manual OTP form contract, account session refresh, same-order
recovery after simulated order and payment response timeouts, and paid order
history. It uses the same pinned Backend and loopback-only runner.

Open an order's timeline to see when it was placed, paid in the simulation,
or cancelled. Older receipts retain their original placement time.
After simulated payment, use the next action on the order to simulate
preparation, shipping and delivery. Each transition appears in the timeline.
To try a previous order again, add its items from Account and open the cart
to review the current server quote before submitting a new order.

To retain the test catalog, accounts, concepts and orders between runs, set
`AROMAN_DEMO_CHECKOUT_DIR` for the checkout preview, for example
`AROMAN_DEMO_CHECKOUT_DIR="$HOME/aroman-demo-data" npm run preview:checkout:local`
with the same Backend and Python settings. Use a new directory or an empty
private directory with mode `0700`. Sign in again with the same demo mobile
number after restarting. Reuse the directory only with its owning preview.
If forced termination leaves an empty `.preview.lock` directory behind,
remove it only after verifying that the previous preview has stopped.

1. In Backend, copy `.env.example` to `.env`. Set strong, different OTP and session peppers, `CORS_ORIGINS=http://localhost:3000`, and `COOKIE_SECURE=false` for local HTTP. Keep `SMS_PROVIDER=unconfigured` for ordinary development. Run `docker compose up --build` and confirm `http://localhost:8000/health/ready` returns 200. Seed data is managed by the backend.
2. In FrontEnd, copy `.env.example` to `.env.local`, run `npm ci`, then `npm run dev`. Open `http://localhost:3000`. Both hosts must be `localhost`.
3. Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check` before review. GitHub Actions runs those same install and verification steps on pull requests to `develop` and `main` with Node.js 22. With the frontend and seeded backend running and system Chrome installed, run `npm run test:browser` and `npm run screenshots` locally. These browser checks need the seeded FastAPI service and are not part of GitHub CI. They exercise the real public API, mobile Studio composition, unauthenticated save, protected-route 401, and SMS-unavailable 503. Screenshot capture waits for 24 rendered notes and saves home, shop, and Studio states at 320, 390, 768, and 1440 pixels: loaded library, one selection, three layers, six notes, and result. It fails on missing API data or unexpected browser errors. Set `CHROME_BIN` if Chrome is installed elsewhere. Set `FRONTEND_ORIGIN` and `AROMAN_BROWSER_API_BASE_URL` only when using nondefault local ports; keep both application URLs on the same `localhost` hostname.

A real SMS service is not configured. With the default provider, login shows the backend's unavailable response. To exercise OTP in isolated backend tests, use the backend's existing `tests/conftest.py` fixture: `SMS_PROVIDER=fake` is limited to test/development with `FAKE_SMS_ENABLED=true`; the fixture reads the code from backend process memory, not HTTP. Run `cd ../Backend && .venv/bin/pytest tests/test_foundation.py ../FrontEnd/tests/integration/test_contract.py`. The FrontEnd contract test creates its own temporary SQLite database and checks save, reopen, edit, duplicate, and delete through FastAPI TestClient. Do not run the fake provider as a publicly reachable application or expose its messages. The UI can be visually checked through challenge and error states without a delivered code.

GitHub Actions runs `npm run test:browser:auth` on Frontend pull requests after the production build. CI starts that compiled Next.js app and uses the runner's system Chrome; no Backend process or SMS provider is involved. The Playwright journey intercepts all `/api/v1/` requests in one isolated browser context and simulates the auth contract, including the verification response's HttpOnly session cookie. Its OTP and session are test-local fixtures; this proves browser behavior against the mock contract, not real Backend authentication or SMS delivery.

To run the same mocked browser journey locally, start the FrontEnd with `npm run dev`, ensure system Chrome/Chromium is available (or set `CHROME_BIN`), then run `npm run test:browser:auth`. The full `npm run test:browser`, `npm run test:browser:guided`, `npm run test:browser:responsive`, and `npm run test:browser:integration` journeys still require their separate seeded local FastAPI setup. M2-A3's real authentication contract verification remains separate: run `cd ../Backend && .venv/bin/pytest tests/test_foundation.py ../FrontEnd/tests/integration/test_contract.py`; it uses the in-process FastAPI routes, `FakeSMS`, and temporary SQLite database. No real SMS delivery is part of the CI browser auth test.

For the isolated Guided Save-to-account browser flow, start the FrontEnd with `npm run dev`, ensure system Chrome/Chromium is available (or set `CHROME_BIN`), then run `npm run test:browser:guided-save`. This test intercepts every `/api/v1/` request in one browser context and uses explicitly synthetic, DTO-shaped family/note fixtures plus in-memory auth and concept state. It exercises the real Guided, login-dialog, Save, account, and Creative Studio UI, but does not connect to FastAPI or prove Backend persistence. The OTP and session credentials exist only in the test process; the test does not call SMS or write screenshots.

For the Guided-to-Creative edit/save/reopen browser regression, start the FrontEnd with `npm run dev`, ensure system Chrome/Chromium is available (or set `CHROME_BIN`), then run `npm run test:browser:guided-creative-save`. It uses the same isolated synthetic catalog and in-memory authentication/concept fixture as the Guided Save journey. It exercises the real six-step Guided questionnaire, one-time draft transfer, Creative Studio editing, anonymous login prompt, explicit Save retry, account listing, and reopen-by-ID UI. This mocked journey verifies Frontend behavior against the fixture contract; it does not prove real FastAPI persistence, real SMS delivery, or production authentication. It does not write screenshots.

Run `npm run test:fixture:guided-save` to check the isolated create contract without a browser or Backend. Each valid authenticated concept POST receives HTTP 201 and a new ID; list and by-ID reads retain both records. Repeated accepted POSTs can therefore create duplicate concepts. The fixture does not guarantee idempotency. Browser Save controls prevent repeated clicks while a request is pending (`npm run test:browser:save-pending` checks five clicks result in one POST and one record). After an ambiguous network failure, the client must not retry Save automatically because the first POST may have been accepted.

To verify Creative Save failure recovery, run `npm run test:browser:save-retry` with the local FrontEnd and system Chrome/Chromium available. It runs the same Guided-to-Creative UI journey but injects one synthetic HTTP 503 on the first valid Save request; the explicit retry then succeeds in the in-memory fixture. This proves the browser UI preserves edits and exposes a retry after the mocked error. It does not prove FastAPI persistence, real SMS delivery, or real service-failure behavior.

## Pinned OpenAPI contract

With `npm ci`, Python 3.12, and the Backend runtime dependencies installed, run
`npm run types:api:check`. It verifies that the adjacent `../Backend` checkout is at
the pinned revision, exports its actual FastAPI OpenAPI document without connecting
to a database, compares that JSON semantically with `docs/openapi.m1a.json`, and
compares types regenerated by the installed `openapi-typescript` with
`src/lib/api/generated.ts`. The check creates temporary files and never rewrites
either committed artifact. Use `AROMAN_TEST_BACKEND_DIR` for another pinned Backend
checkout and `AROMAN_TEST_PYTHON` for its Python interpreter (for example,
`../Backend/.venv/bin/python`). Run `npm run test:api-contract` for drift-detection
regressions; these use temporary copies of the artifacts.

To intentionally refresh both artifacts after reviewing a Backend schema change,
first update the single pinned SHA consistently as described below. Then run
`npm run types:api:refresh` against that exact Backend revision and review the JSON
and TypeScript diffs before committing them. A standalone `npm run types:api` only
regenerates types from the existing snapshot; it does not validate Backend alignment.
The CI `real-stack-browser` job requires both the contract check and its negative
tests before starting the browser journey.

Schema and generated-type alignment only detect declared OpenAPI drift. They do not
prove every runtime behavior, HTTP error code, database rule, or authorization
policy. The separate real-stack browser gate tests authenticated workflows.

# Real FrontEnd–Backend browser gate

The real-stack Chromium gates run Next.js against the pinned public Backend commit
`0be24c4597bd693e70348243c26e550a20a8ad0e`. Both migrate and seed a fresh
test database, then start FastAPI and Next.js on loopback. The fake OTP is read
from the FastAPI process through a private Unix socket. The SQLite gate uses a
temporary database file. The PostgreSQL gate creates its own PostgreSQL 17 Docker
container with random test credentials, a Docker-selected port bound only to
`127.0.0.1`, and a memory-backed data directory. It neither accepts an external
database URL nor attaches a persistent volume. The runner stops only its own
container and removes temporary files and child processes on success, failure,
and SIGINT/SIGTERM; it reports cleanup failures.

With Node.js 22, Python 3.12, Chromium (`CHROME_BIN` if needed), `npm ci`, and the
Backend runtime dependencies from its `pyproject.toml` installed, run the SQLite
gate:

```sh
AROMAN_TEST_BACKEND_DIR=../Backend npm run test:browser:real-stack
```

For PostgreSQL, also install Docker with a running daemon and the Backend's
`psycopg[binary]>=3.2,<4` and `httpx>=0.27,<1` dependencies. Run:

```sh
AROMAN_TEST_BACKEND_DIR=../Backend npm run test:browser:real-stack:postgres
AROMAN_TEST_BACKEND_DIR=../Backend npm run test:postgres:transactions
```

Set `AROMAN_TEST_PYTHON` to a Python interpreter with those dependencies if needed.
An unavailable container fails the PostgreSQL gate explicitly; it never falls back
to SQLite. Both gates check the actual database dialect, migration revision, and
seed counts before the browser journey.

The Backend checkout must be at the exact pinned commit. To update it deliberately,
review the new Backend contract and migrations, then update the SHA in
`scripts/backend-pin.mjs`, `.github/workflows/ci.yml`, and this document
together. CI runs independent SQLite and PostgreSQL real-stack jobs alongside the
synthetic Chromium, Firefox, and WebKit verification. These journeys cover the
specified single-user browser workflow. The separate transaction command starts
another disposable PostgreSQL 17 database, verifies its identity before migration
and before using test-only accounts, then exercises the pinned FastAPI routes with
independent request contexts and database sessions. It checks that overlapping
full-replacement updates block on the concept row and end in one complete state;
that invalid input and a database insert failure roll back note changes; that a
duplicate/update race copies a complete state; and that simultaneous foreign-user
reads and writes return 404. It also checks distinct IDs for repeated accepted
creates and verifies concept-note relationships and uniqueness in PostgreSQL.
The test-only insert-failure trigger exists only in the generated database and is
removed after the assertion. Transaction data cannot affect the browser journey,
which uses its own container. CI runs this command as a required step in the
PostgreSQL job and does not use SQLite as a fallback.

These tests cover the specified transaction invariants. They do not replace load
testing or prove throughput or latency under production traffic. They also do not
establish production role permissions, backups, or deployment configuration.
