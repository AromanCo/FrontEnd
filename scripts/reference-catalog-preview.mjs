#!/usr/bin/env node
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const frontend = resolve(import.meta.dirname, '..');
const backend = resolve(process.env.AROMAN_TEST_BACKEND_DIR || join(frontend, '..', 'Backend'));
const backendSha = 'd2d026ab01da57b7d18a7fcc2e640edb629d481e';
const pr35LoaderSha = 'b77af2bd1474484df4ab22845e109c455e53de9e';
const revision = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: backend, encoding: 'utf8' });
assert.equal(revision.status, 0, `Backend checkout unavailable: ${revision.stderr}`);
assert.equal(revision.stdout.trim(), backendSha, 'Backend checkout must be the final local preview setup commit');
const loaderAncestor = spawnSync('git', ['merge-base', '--is-ancestor', pr35LoaderSha, backendSha], {
  cwd: backend,
  encoding: 'utf8',
});
assert.equal(loaderAncestor.status, 0, 'Backend preview setup must retain the loader from PR #35');

const python = resolve(process.env.AROMAN_TEST_PYTHON || join(backend, '.venv/bin/python'));
const originalTsconfig = await readFile(join(frontend, 'tsconfig.json'), 'utf8');
const nextDist = `.next-reference-preview-${randomBytes(6).toString('hex')}`;
const temp = await mkdtemp(join(tmpdir(), 'aroman-reference-preview-'));
const databasePath = join(temp, 'reference-catalog.sqlite3');
const databaseUrl = `sqlite:///${databasePath}`;
const otpSocket = join(temp, 'fake-sms-otp.sock');
const children = [];
let cleaning;

const reservePort = () => new Promise((resolvePort, reject) => {
  const server = createServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    server.close(() => resolvePort(port));
  });
});

function run(command, args, cwd, env) {
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', timeout: 120_000 });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${result.error?.message || result.stderr || result.stdout}`);
  }
  if (result.stdout.trim()) console.log(result.stdout.trim());
}

function start(command, args, cwd, env) {
  const child = spawn(command, args, {
    cwd,
    env,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let diagnostics = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => {
    diagnostics = (diagnostics + chunk.toString()).slice(-5000);
    if (process.env.AROMAN_PREVIEW_VERBOSE === 'true') process.stdout.write(chunk);
  });
  children.push({ child, diagnostics: () => diagnostics });
  return children.at(-1);
}

async function ready(url, service) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (service.child.exitCode !== null || service.child.signalCode !== null) {
      throw new Error(`Service exited during startup:\n${service.diagnostics()}`);
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch { /* The service is still starting. */ }
    await new Promise(resolveWait => setTimeout(resolveWait, 250));
  }
  throw new Error(`Service did not become ready: ${url}\n${service.diagnostics()}`);
}

async function cleanup() {
  for (const { child } of [...children].reverse()) {
    if (!child.pid) continue;
    try { process.kill(process.platform === 'win32' ? child.pid : -child.pid, 'SIGTERM'); }
    catch { /* The process already exited. */ }
  }
  await Promise.all(children.map(({ child }) => new Promise(resolveExit => {
    if (child.exitCode !== null || child.signalCode !== null) return resolveExit();
    const timer = setTimeout(() => {
      try { process.kill(process.platform === 'win32' ? child.pid : -child.pid, 'SIGKILL'); }
      catch { /* The process already exited. */ }
    }, 3000);
    timer.unref();
    child.once('exit', () => { clearTimeout(timer); resolveExit(); });
  })));

  await rm(temp, { recursive: true, force: true });
  await rm(join(frontend, nextDist), { recursive: true, force: true });
  const currentTsconfig = await readFile(join(frontend, 'tsconfig.json'), 'utf8');
  if (currentTsconfig !== originalTsconfig) {
    const current = JSON.parse(currentTsconfig);
    const original = JSON.parse(originalTsconfig);
    current.include = current.include.filter(entry => !entry.startsWith(`${nextDist}/`));
    if (JSON.stringify(current) !== JSON.stringify(original)) {
      throw new Error('Next.js changed tsconfig.json beyond the temporary preview type entry');
    }
    await writeFile(join(frontend, 'tsconfig.json'), originalTsconfig);
  }
}

function cleanOnce() { return cleaning ??= cleanup(); }
const signalPromise = new Promise(resolveSignal => {
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => resolveSignal(signal));
});

try {
  const apiPort = await reservePort();
  const frontendPort = await reservePort();
  const apiOrigin = `http://127.0.0.1:${apiPort}`;
  const frontendOrigin = `http://127.0.0.1:${frontendPort}`;
  const env = {
    ...process.env,
    ENVIRONMENT: 'test',
    DATABASE_URL: databaseUrl,
    OTP_PEPPER: randomBytes(32).toString('hex'),
    SESSION_PEPPER: randomBytes(32).toString('hex'),
    SMS_PROVIDER: 'fake',
    FAKE_SMS_ENABLED: 'true',
    COOKIE_SECURE: 'false',
    CORS_ORIGINS: frontendOrigin,
    DEMO_CHECKOUT_ENABLED: 'false',
    AROMAN_DEMO_CHECKOUT_ENABLED: 'false',
    AROMAN_RELEASE_SCOPE: 'full',
    AROMAN_TEST_DB_MODE: 'sqlite',
    AROMAN_TEST_API_PORT: String(apiPort),
    AROMAN_TEST_OTP_SOCKET: otpSocket,
    AROMAN_TEST_NEXT_DIST_DIR: nextDist,
    AROMAN_API_BASE_URL: `${apiOrigin}/api/v1`,
    NEXT_PUBLIC_AROMAN_API_BASE_URL: `${apiOrigin}/api/v1`,
    AROMAN_BROWSER_API_BASE_URL: `${apiOrigin}/api/v1`,
    FRONTEND_ORIGIN: frontendOrigin,
    PYTHONPATH: backend,
    NEXT_TELEMETRY_DISABLED: '1',
  };

  run(python, ['-m', 'alembic', 'upgrade', 'head'], backend, env);
  run(python, [
    '-m', 'scripts.prepare_reference_preview_taxonomy',
    '--database-url', databaseUrl,
    '--prepare-reference-taxonomy',
  ], backend, env);
  run(python, [
    '-m', 'scripts.seed_reference_catalog_preview',
    '--database-url', databaseUrl,
    '--load-reference-preview',
  ], backend, env);
  // The preview bootstrap must be safe to repeat on its owned SQLite file.
  run(python, [
    '-m', 'scripts.prepare_reference_preview_taxonomy',
    '--database-url', databaseUrl,
    '--prepare-reference-taxonomy',
  ], backend, env);
  run(python, [
    '-m', 'scripts.seed_reference_catalog_preview',
    '--database-url', databaseUrl,
    '--load-reference-preview',
  ], backend, env);

  const api = start(python, [join(frontend, 'scripts/real-stack-api.py')], backend, env);
  await ready(`${apiOrigin}/health/ready`, api);
  const next = start(process.execPath, [
    join(frontend, 'node_modules/next/dist/bin/next'),
    'dev', '--hostname', '127.0.0.1', '--port', String(frontendPort),
  ], frontend, env);
  await ready(`${frontendOrigin}/shop`, next);

  console.log(`AROMAN reference preview: ${frontendOrigin}`);
  console.log(`Catalog API: ${apiOrigin}/api/v1`);
  console.log(`Private FakeSMS OTP socket: ${otpSocket}`);
  console.log('Database: fresh temporary SQLite; families/notes plus 3 reference products; demo checkout is disabled.');
  console.log('Preview stays available until Ctrl+C; shutdown removes the temporary DB and services.');

  const unexpectedExit = Promise.race(children.map(({ child, diagnostics }) => new Promise((_, reject) => {
    child.once('exit', (code, signal) => reject(new Error(`Preview service exited (${code ?? signal}):\n${diagnostics()}`)));
  })));
  const signal = await Promise.race([unexpectedExit, signalPromise]);
  if (signal) console.log(`Stopping local preview after ${signal}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  try { await cleanOnce(); }
  catch (error) { console.error(error); process.exitCode = 1; }
}
