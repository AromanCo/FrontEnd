import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createConnection } from 'node:net';
import { openBrowser, watchPage, assertNoBrowserErrors } from './browser-utils.mjs';

const origin = process.env.FRONTEND_ORIGIN;
const apiBase = process.env.AROMAN_BROWSER_API_BASE_URL;
const otpSocket = process.env.AROMAN_TEST_OTP_SOCKET;
const captureDir = process.env.AROMAN_CAPTURE_DIR;
assert.ok(origin && apiBase && otpSocket && captureDir && process.env.AROMAN_TEST_DB_MODE === 'sqlite', 'run against the disposable MVP preview and provide AROMAN_CAPTURE_DIR');

function readOtp(mobile) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(otpSocket);
    let response = '';
    socket.setTimeout(5000, () => socket.destroy(new Error('FakeSMS IPC timed out')));
    socket.on('connect', () => socket.write(`${mobile}\n`));
    socket.on('data', chunk => { response += chunk.toString(); if (response.includes('\n')) socket.end(); });
    socket.on('end', () => {
      try { const { code } = JSON.parse(response); assert.match(code, /^\d{6}$/); resolve(code); }
      catch (error) { reject(error); }
    });
    socket.on('error', reject);
  });
}

async function assertNoHorizontalOverflow(page, label) {
  const layout = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
  assert.ok(layout.document <= layout.viewport + 1 && layout.body <= layout.viewport + 1, `${label} overflows horizontally: ${JSON.stringify(layout)}`);
  return layout;
}

async function capture(page, name, fullPage = false) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await page.screenshot({ path: path.join(captureDir, `${name}.png`), animations: 'disabled', fullPage });
}

async function enterEditor(page, name, noteIndex = 0) {
  await page.goto(origin);
  await page.getByRole('link', { name: 'شروع ساخت رایحه', exact: true }).click();
  await page.waitForURL(`${origin}/studio/creative`);
  await page.locator('#studio-panel-1').waitFor({ state: 'visible' });
  await page.locator('#studio-panel-0[data-note-status="ready"][data-note-count="24"]').waitFor({ state: 'attached' });
  await page.getByRole('textbox', { name: 'نام مفهوم', exact: true }).fill(name);
  const addTop = page.getByRole('button', { name: 'افزودن نت به لایهٔ آغازین', exact: true });
  const box = await addTop.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `layer picker target is too small: ${JSON.stringify(box)}`);
  await addTop.click();
  await page.getByText('افزودن نت به لایهٔ آغازین', { exact: true }).waitFor();
  const noteButton = page.locator('.faceted-note-grid button').nth(noteIndex);
  const noteName = await noteButton.locator('.faceted-note-name').textContent();
  await noteButton.click();
  await page.getByRole('button', { name: 'بازگشت به لایه‌ها', exact: true }).click();
  await page.locator('.composition-layer[data-layer="top"] .composition-note').waitFor();
  assert.equal(await page.locator('.composition-layer[data-layer="top"] .composition-note strong').first().textContent(), noteName);
  return { noteName };
}

await mkdir(captureDir, { recursive: true });
const browser = await openBrowser();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const report = watchPage(page, status => status === 401, () => false);
  const writes = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname === '/api/v1/fragrance-concepts' && request.method() !== 'GET') writes.push(request.method());
  });

  await page.goto(origin);
  await page.getByRole('heading', { name: 'رایحه‌ات را بساز', exact: true }).waitFor();
  const homeAction = await page.getByRole('link', { name: 'شروع ساخت رایحه', exact: true }).boundingBox();
  assert.ok(homeAction && homeAction.y >= 0 && homeAction.y + homeAction.height <= 844, `primary Home action falls below the first 390×844 viewport: ${JSON.stringify(homeAction)}`);
  assert.ok((await assertNoHorizontalOverflow(page, 'mobile Home')).document <= 390);
  await capture(page, 'home-390');

  const name = 'بهارِ روشن؛ خاطره‌ای آرام و ماندگار';
  const { noteName } = await enterEditor(page, name);
  assert.equal(await page.getByRole('textbox', { name: 'نام مفهوم', exact: true }).inputValue(), name);
  assert.equal(await assertNoHorizontalOverflow(page, 'mobile Creative').then(value => value.document <= 390), true);
  await capture(page, 'creative-390');
  await page.getByRole('button', { name: 'ذخیرهٔ طرح', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'ورود برای ذخیره' });
  await dialog.waitFor();
  await dialog.getByLabel('شماره موبایل').fill('09990000004');
  const challenge = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/auth/challenges' && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'دریافت کد', exact: true }).click();
  assert.equal((await challenge).status(), 202);
  await dialog.getByLabel('کد شش رقمی').fill(await readOtp('+989990000004'));
  const verify = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/auth/verify' && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'تأیید و ورود', exact: true }).click();
  assert.equal((await verify).status(), 200);
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.getByRole('textbox', { name: 'نام مفهوم', exact: true }).inputValue(), name, 'sign-in preserves the named design');
  assert.equal(await page.locator('.composition-layer[data-layer="top"] .composition-note strong').first().textContent(), noteName, 'sign-in preserves the chosen note and target layer');
  assert.deepEqual(writes, [], 'sign-in does not save the concept');
  const created = page.waitForResponse(response => new URL(response.url()).pathname === '/api/v1/fragrance-concepts' && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'ذخیرهٔ طرح', exact: true }).click();
  assert.equal((await created).status(), 201);
  const { id } = await created.then(response => response.json());
  await page.waitForURL(`${origin}/studio/creative?concept=${id}`);
  assert.deepEqual(writes, ['POST'], 'one explicit save creates one concept');
  await page.getByText('مفهوم رایحه با موفقیت ذخیره شد.', { exact: true }).waitFor();
  await page.goto(`${origin}/account`);
  await page.getByRole('heading', { name: 'طرح‌های من', exact: true }).waitFor();
  await page.locator(`a[href="/studio/creative?concept=${encodeURIComponent(id)}"]`).waitFor();
  await capture(page, 'saved-account-390', true);
  await page.locator(`a[href="/studio/creative?concept=${encodeURIComponent(id)}"]`).click();
  await page.waitForURL(`${origin}/studio/creative?concept=${id}`);
  await page.waitForFunction(expected => document.querySelector('#studio-panel-1 input[aria-label="نام مفهوم"]')?.value === expected, name);
  await page.locator('.composition-layer[data-layer="top"] .composition-note strong').getByText(noteName, { exact: true }).waitFor();
  console.log(`Home → Creative → FakeSMS sign-in → explicit save → Account reopen PASS; saved ${id} with ${noteName}; one POST`);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin);
  await page.getByRole('heading', { name: 'رایحه‌ات را بساز', exact: true }).waitFor();
  await assertNoHorizontalOverflow(page, 'desktop Home');
  await capture(page, 'home-1440');
  await enterEditor(page, 'ترکیب نمونه برای مرور دسکتاپ', 1);
  await assertNoHorizontalOverflow(page, 'desktop Creative');
  await capture(page, 'creative-1440');
  assertNoBrowserErrors(report, 'Home to saved design');
  await writeFile(path.join(captureDir, 'journey.txt'), `Revision: ${process.env.AROMAN_PREVIEW_FRONTEND_SHA || 'recorded by caller'}\nSaved concept: ${id}\nSelected note: ${noteName}\nWrites: ${writes.join(', ')}\n`);
  await context.close();
} finally {
  await browser.close();
}
