import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { lstat, mkdir, mkdtemp, readdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { testBackendSha as backendSha } from './r3c-b-test-backend-pin.mjs';
import { f1AccountBackendSha } from './f1-account-backend-pin.mjs';
import { f2ConceptBackendSha } from './f2-concept-backend-pin.mjs';
import { captureTestContainerId, cleanupTestContainer } from './real-stack-container-cleanup.mjs';

const frontend = resolve(import.meta.dirname, '..');
const mode = process.argv[2] || 'sqlite';
const isF5Mvp = mode === 'f5-mvp';
const isMvpCheckout = mode === 'mvp-checkout' || mode === 'mvp-checkout-journey';
const isMvpCheckoutJourney = mode === 'mvp-checkout-journey';
const demoDataPath = process.env.AROMAN_DEMO_CHECKOUT_DIR;
assert.ok(!demoDataPath || mode === 'mvp-checkout', 'AROMAN_DEMO_CHECKOUT_DIR is only supported by the interactive mvp-checkout preview');
const isMvpPreview = mode === 'mvp-preview' || mode === 'mvp-checkout';
// The visual-slice journey runs on the same stack as guide-return.
const isGuideReturn = mode === 'guide-return' || mode === 'visual-slice';
const usesSqlite = mode === 'sqlite' || isMvpPreview || isMvpCheckoutJourney || isGuideReturn;
assert.ok(['sqlite', 'postgres', 'transactions', 'f1-account', 'f2-concepts', 'f3-continuity', 'f5-mvp', 'mvp-preview', 'mvp-checkout', 'mvp-checkout-journey', 'guide-return', 'visual-slice'].includes(mode) && process.argv.length <= 3, 'Usage: real-stack-runner.mjs [sqlite|postgres|transactions|f1-account|f2-concepts|f3-continuity|f5-mvp|mvp-preview|mvp-checkout|mvp-checkout-journey|guide-return|visual-slice]');
if (mode === 'f1-account') {
  assert.equal(
    process.env.AROMAN_F1_ACCOUNT_EPHEMERAL_ACK,
    'isolated-postgres-fakesms-only',
    'F1 account rehearsal is separately approval-gated: set AROMAN_F1_ACCOUNT_EPHEMERAL_ACK=isolated-postgres-fakesms-only only after owner approval and exact resource preflight',
  );
}
if (mode === 'f2-concepts') {
  assert.equal(
    process.env.AROMAN_F2_CONCEPT_EPHEMERAL_ACK,
    'f2-isolated-postgres-fakesms-only',
    'F2 saved-concept rehearsal is separately approval-gated: set AROMAN_F2_CONCEPT_EPHEMERAL_ACK=f2-isolated-postgres-fakesms-only only after fresh owner approval and exact resource preflight',
  );
}
if (mode === 'f3-continuity') {
  assert.equal(
    process.env.AROMAN_F3_CONTINUITY_EPHEMERAL_ACK,
    'f3-isolated-postgres-fakesms-only',
    'F3 saved-source rehearsal is separately approval-gated: set AROMAN_F3_CONTINUITY_EPHEMERAL_ACK=f3-isolated-postgres-fakesms-only only after fresh owner approval and exact resource preflight',
  );
}
if (isF5Mvp) {
  assert.equal(
    process.env.AROMAN_F5_MVP_EPHEMERAL_ACK,
    'f5-isolated-postgres-fakesms-only',
    'F5 MVP rehearsal is separately approval-gated: set AROMAN_F5_MVP_EPHEMERAL_ACK=f5-isolated-postgres-fakesms-only only after fresh owner approval and exact resource preflight',
  );
}
const backend = resolve(process.env.AROMAN_TEST_BACKEND_DIR || join(frontend, '..', 'Backend'));
const revision = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: backend, encoding: 'utf8' });
assert.equal(revision.status, 0, `Backend checkout unavailable: ${revision.stderr}`);
const demoCheckoutBackendSha = 'a61be566e04f0a8c06e59486b4370a7a4dafce15';
const expectedBackend = mode === 'f1-account'
  ? f1AccountBackendSha
  : isF5Mvp || isMvpPreview || isGuideReturn || ['f2-concepts', 'f3-continuity'].includes(mode) ? f2ConceptBackendSha : backendSha;
assert.equal(revision.stdout.trim(), isMvpCheckout ? demoCheckoutBackendSha : expectedBackend, 'Backend checkout must be at the pinned SHA');

const tsconfigPath = join(frontend, 'tsconfig.json');
const originalTsconfig = await readFile(tsconfigPath, 'utf8');
const children = [];
let containerId;
const CLEANUP_COMMAND_TIMEOUT_MS = 5000;
const python = process.env.AROMAN_TEST_PYTHON || 'python3.12';
const reservePort = () => new Promise((resolvePort, reject) => {
  const server = createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    server.close(() => resolvePort(port));
  });
});
const temp = await mkdtemp(join(tmpdir(), 'aroman-real-stack-'));
const nextDist = `.next-real-stack-${randomBytes(6).toString('hex')}`;
let env;
let demoDataLock;

async function openDemoData(path) {
  const directory = resolve(path);
  assert.ok(!/[?#%]/.test(directory), 'The demo data path cannot contain ?, # or %');
  try { await mkdir(directory, { mode: 0o700 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  const info = await lstat(directory);
  assert.ok(info.isDirectory() && (info.mode & 0o077) === 0,
    'Set AROMAN_DEMO_CHECKOUT_DIR to a new or private (0700) directory');
  const lock = join(directory, '.preview.lock');
  try { await mkdir(lock, { mode: 0o700 }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error('This demo data directory is already locked by a preview');
  }
  demoDataLock = lock;
  const marker = '.aroman-checkout';
  const entries = (await readdir(directory)).filter(entry => entry !== '.preview.lock');
  if (entries.length === 0) {
    await writeFile(join(directory, marker), 'aroman-demo-checkout-v1\n', { mode: 0o600, flag: 'wx' });
    return { directory, reuse: false };
  }
  assert.ok(entries.includes(marker), 'Choose an empty folder or an existing Aroman demo data folder');
  for (const entry of entries) {
    assert.ok(entry === marker || /^test\.sqlite3(?:\.orders)?(?:-(?:journal|wal|shm))?$/.test(entry),
      'Unexpected files in demo data directory');
    const file = await lstat(join(directory, entry));
    assert.ok(file.isFile() && file.nlink === 1, 'Demo data files must be regular files');
  }
  assert.equal(await readFile(join(directory, marker), 'utf8'), 'aroman-demo-checkout-v1\n');
  assert.ok(!entries.includes('test.sqlite3.orders') || entries.includes('test.sqlite3'),
    'The demo catalog database is missing');
  return { directory, reuse: entries.includes('test.sqlite3') };
}

function makeEnv(apiPort, frontendPort, databaseUrl, postgres = null) {
  const apiOrigin = `http://localhost:${apiPort}`;
  const frontendOrigin = `http://localhost:${frontendPort}`;
  return {
    ...process.env,
    DEMO_CHECKOUT_ENABLED: String(isMvpCheckout),
    AROMAN_DEMO_CHECKOUT_ENABLED: String(isMvpCheckout),
    AROMAN_TEST_REUSE_DEMO_DB: 'false',
    ...(isF5Mvp || isMvpPreview || isMvpCheckoutJourney || isGuideReturn || ['f1-account', 'f2-concepts', 'f3-continuity'].includes(mode) ? { AROMAN_RELEASE_SCOPE: 'full' } : {}),
    ENVIRONMENT: 'test',
    DATABASE_URL: databaseUrl,
    OTP_PEPPER: randomBytes(32).toString('hex'),
    SESSION_PEPPER: randomBytes(32).toString('hex'),
    SMS_PROVIDER: 'fake',
    FAKE_SMS_ENABLED: 'true',
    DEMO_FIXED_OTP_ENABLED: String(isMvpCheckout),
    COOKIE_SECURE: 'false',
    CORS_ORIGINS: frontendOrigin,
    AROMAN_TEST_OTP_SOCKET: join(temp, 'otp.sock'),
    AROMAN_TEST_API_PORT: String(apiPort),
    NEXT_PUBLIC_AROMAN_API_BASE_URL: `${apiOrigin}/api/v1`,
    AROMAN_API_BASE_URL: `${apiOrigin}/api/v1`,
    FRONTEND_ORIGIN: frontendOrigin,
    AROMAN_BROWSER_API_BASE_URL: `${apiOrigin}/api/v1`,
    PYTHONPATH: backend,
    AROMAN_TEST_NEXT_DIST_DIR: nextDist,
    AROMAN_TEST_DB_MODE: usesSqlite ? 'sqlite' : isF5Mvp || ['f1-account', 'f2-concepts', 'f3-continuity'].includes(mode) ? 'postgres' : mode,
    AROMAN_TEST_DB_USER: postgres?.user || '',
    AROMAN_TEST_DB_NAME: postgres?.database || '',
  };
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', timeout: 120000 });
  if (result.error || result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed:\n${result.error?.message || result.stderr || result.stdout}`);
  if (['real-stack-db-check.py', 'postgres-transactions.py'].some(name => args[0].endsWith(name))) console.log(result.stdout.trim());
}
function docker(args, allowFailure = false, timeoutMs = args[0] === 'run' ? 120000 : 30000) {
  const result = spawnSync('docker', args, { cwd: frontend, encoding: 'utf8', timeout: timeoutMs });
  if (!allowFailure && (result.error || result.status !== 0)) {
    throw new Error(`Docker ${args[0]} failed: ${result.error?.message || result.stderr || result.stdout}`);
  }
  return result;
}
async function isolatedPostgres() {
  const nonce = randomBytes(10).toString('hex');
  const user = `aroman_test_${nonce}`;
  const database = `aroman_test_${nonce}`;
  const password = randomBytes(32).toString('hex');
  const containerName = `aroman-real-stack-${nonce}`;
  try {
    const cidFile = join(temp, 'postgres-container-id');
    const started = docker(['run', '--detach', '--rm', '--cidfile', cidFile, '--name', containerName,
      '--label', 'aroman.real-stack=test-owned', '--publish', '127.0.0.1::5432',
      '--tmpfs', '/var/lib/postgresql/data:rw,size=256m',
      '--env', `POSTGRES_USER=${user}`, '--env', `POSTGRES_PASSWORD=${password}`,
      '--env', `POSTGRES_DB=${database}`, 'postgres:17'], true);
    let cidFileContents = '';
    try { cidFileContents = await readFile(cidFile, 'utf8'); } catch { /* stdout may still contain the ID. */ }
    containerId = captureTestContainerId(started, cidFileContents);
    if (started.error || started.status !== 0) {
      throw new Error('Docker run failed after a test container identity was captured.');
    }
  } catch (error) {
    throw new Error(`Isolated PostgreSQL container unavailable: ${error.message}`);
  }
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (docker(['inspect', '--format', '{{.State.Running}}', containerId]).stdout.trim() !== 'true') {
      throw new Error('Isolated PostgreSQL container exited during startup');
    }
    if (docker(['exec', containerId, 'pg_isready', '-h', '127.0.0.1', '-U', user, '-d', database], true).status === 0) {
      const binding = docker(['port', containerId, '5432/tcp']).stdout.trim();
      const match = /^127\.0\.0\.1:(\d+)$/.exec(binding);
      assert.ok(match, `PostgreSQL port is not exclusively bound to loopback: ${binding}`);
      return { url: `postgresql+psycopg://${user}:${password}@127.0.0.1:${match[1]}/${database}?connect_timeout=3`, user, database };
    }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Isolated PostgreSQL container did not become ready within 90 seconds');
}
function start(command, args, cwd) {
  const child = spawn(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let diagnostics = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => {
    diagnostics = (diagnostics + chunk.toString()).slice(-6000);
  });
  children.push(child);
  return { child, diagnostics: () => diagnostics };
}
async function ready(url, processInfo) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (processInfo.child.exitCode !== null || processInfo.child.signalCode !== null) {
      throw new Error(`Server exited during startup:\n${processInfo.diagnostics()}`);
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch { /* Startup is in progress. */ }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`Server did not become ready: ${url}\n${processInfo.diagnostics()}`);
}
async function cleanup() {
  const failures = [];
  for (const child of children.reverse()) {
    if (child.pid) {
      try { process.kill(-child.pid, 'SIGTERM'); } catch { /* Already exited. */ }
    }
  }
  await Promise.all(children.map(child => new Promise(resolveDone => {
    if (child.exitCode !== null || child.signalCode !== null) return resolveDone();
    const timer = setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* Already exited. */ } }, 3000);
    timer.unref();
    child.once('exit', () => { clearTimeout(timer); resolveDone(); });
  })));
  try {
    await cleanupTestContainer({
      containerId,
      docker: (args, allowFailure) => docker(args, allowFailure, CLEANUP_COMMAND_TIMEOUT_MS),
    });
  } catch (error) {
    failures.push(error instanceof Error ? error.message : 'Test PostgreSQL container cleanup failed.');
  }
  if (demoDataLock) {
    try { await rmdir(demoDataLock); }
    catch (error) { failures.push(error.message); }
  }
  await rm(temp, { recursive: true, force: true });
  await rm(join(frontend, nextDist), { recursive: true, force: true });
  const currentTsconfig = await readFile(tsconfigPath, 'utf8');
  if (currentTsconfig !== originalTsconfig) {
    const current = JSON.parse(currentTsconfig);
    const original = JSON.parse(originalTsconfig);
    current.include = current.include.filter(entry => !entry.startsWith(`${nextDist}/`));
    if (JSON.stringify(current) !== JSON.stringify(original)) {
      throw new Error('Next.js changed tsconfig.json beyond the temporary build entries');
    }
    await writeFile(tsconfigPath, originalTsconfig);
  }
  if (failures.length) throw new Error(failures.join('\n'));
}
let cleaning;
function cleanOnce() { return cleaning ??= cleanup(); }
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  void cleanOnce().catch(error => console.error(error)).finally(() => process.exit(128));
});

try {
  const demoData = demoDataPath ? await openDemoData(demoDataPath) : null;
  const apiPort = await reservePort();
  const frontendPort = await reservePort();
  const postgres = usesSqlite ? null : await isolatedPostgres();
  const sqlitePath = join(demoData?.directory ?? temp, 'test.sqlite3');
  env = makeEnv(apiPort, frontendPort, postgres?.url || `sqlite:///${sqlitePath}`, postgres);
  env.AROMAN_TEST_REUSE_DEMO_DB = String(demoData?.reuse === true);
  if (!demoData?.reuse) {
    run(python, [join(frontend, 'scripts', 'real-stack-db-check.py'), 'before'], backend);
    run(python, ['-m', 'alembic', 'upgrade', 'head'], backend);
    run(python, ['-m', 'aroman.seed'], backend);
  }
  run(python, [join(frontend, 'scripts', 'real-stack-db-check.py'), 'after'], backend);
  if (mode === 'transactions') {
    run(python, [join(frontend, 'scripts', 'postgres-transactions.py')], backend);
  } else {
    const api = start(python, [join(frontend, 'scripts', 'real-stack-api.py')], backend);
    await ready(`http://127.0.0.1:${apiPort}/health/ready`, api);
    const next = start(join(frontend, 'node_modules', '.bin', 'next'), ['dev', '--hostname', '127.0.0.1', '--port', String(frontendPort)], frontend);
    next.child.once('exit', (code, signal) => {
      if (code !== 0 || signal !== null) {
        console.error(`Next.js preview process exited unexpectedly (code=${code}, signal=${signal}):\n${next.diagnostics()}`);
      }
    });
    // Probe the same loopback origin Chromium will use. This catches host-resolution
    // or listener mismatches before the browser journey starts.
    await ready(`${env.FRONTEND_ORIGIN}/studio/guided`, next);
    Object.assign(process.env, env);
    if (isMvpPreview) {
      console.log(`AROMAN MVP: ${env.FRONTEND_ORIGIN}`);
      console.log(`AROMAN API: ${env.AROMAN_API_BASE_URL}`);
      console.log(`Local FakeSMS socket: ${env.AROMAN_TEST_OTP_SOCKET}`);
      if (demoData) console.log(`AROMAN retained demo data: ${demoData.directory}`);
      else console.log('The preview stays up until Ctrl+C. Its demo data is temporary.');
      await new Promise((_, reject) => {
        for (const service of [api, next]) {
          const exited = () => reject(new Error(`Preview service exited:\n${service.diagnostics()}`));
          if (service.child.exitCode !== null || service.child.signalCode !== null) exited();
          else service.child.once('exit', exited);
        }
      });
    } else if (isMvpCheckoutJourney) await import('./demo-checkout-journey.mjs');
    else if (mode === 'f1-account') await import('./f1-account-journey.mjs');
    else if (mode === 'f2-concepts') await import('./f2-concept-journey.mjs');
    else if (mode === 'f3-continuity') await import('./f3-continuity-journey.mjs');
    else if (isF5Mvp) await import('./f5-mvp-journey.mjs');
    else if (isGuideReturn) await import(mode === 'visual-slice' ? './visual-slice-journey.mjs' : './guide-return-journey.mjs');
    else await import('./real-stack-journey.mjs');
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  try { await cleanOnce(); } catch (error) { console.error(error); process.exitCode = 1; }
}
