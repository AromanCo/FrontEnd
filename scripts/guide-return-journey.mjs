// Guide → Creative → save → reopen, two unfinished guides after sign-in, and account switching.
// Real Next.js + FastAPI + SQLite + FakeSMS, started by `real-stack-runner.mjs guide-return`.
import assert from 'node:assert/strict';
import { createConnection } from 'node:net';
import { openBrowser, watchPage, assertNoBrowserErrors, checkLayout, isExpectedAbortedSessionGet } from './browser-utils.mjs';

const frontendOrigin = process.env.FRONTEND_ORIGIN;
const apiBase = process.env.NEXT_PUBLIC_AROMAN_API_BASE_URL;
const privateSocket = process.env.AROMAN_TEST_OTP_SOCKET;
assert.ok(frontendOrigin && apiBase && privateSocket && process.env.AROMAN_TEST_DB_MODE === 'sqlite');
const conceptPath = '/api/v1/fragrance-concepts';
const lastChallenge = new Map();

function privateOtp(e164) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(privateSocket);
    let body = '';
    socket.setTimeout(5000, () => socket.destroy(new Error('Private FakeSMS IPC timed out')));
    socket.on('connect', () => socket.write(`${e164}\n`));
    socket.on('data', chunk => { body += chunk.toString(); if (body.includes('\n')) socket.end(); });
    socket.on('end', () => { try { const { code } = JSON.parse(body); assert.match(code, /^\d{6}$/); resolve(code); } catch (error) { reject(error); } });
    socket.on('error', reject);
  });
}

async function login(page, scope, account) {
  // The pinned Backend allows one code per number per minute.
  const waitMs = 62_000 - (Date.now() - (lastChallenge.get(account.mobile) ?? 0));
  if (waitMs > 0) await new Promise(resolve => setTimeout(resolve, waitMs));
  await scope.getByLabel('شماره موبایل').fill(account.mobile);
  const challenge = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/auth/challenges' && r.request().method() === 'POST');
  await scope.getByRole('button', { name: 'دریافت کد' }).click();
  assert.equal((await challenge).status(), 202);
  lastChallenge.set(account.mobile, Date.now());
  await scope.getByLabel('کد شش رقمی').fill(await privateOtp(account.e164));
  const verify = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/auth/verify' && r.request().method() === 'POST');
  await scope.getByRole('button', { name: 'تأیید و ورود' }).click();
  assert.equal((await verify).status(), 200);
}
async function loginFromPage(page, account) {
  await page.goto(`${frontendOrigin}/login`);
  await login(page, page, account);
  await page.waitForURL(`${frontendOrigin}/account`);
  await page.getByRole('heading', { name: 'طرح‌های من' }).waitFor();
}
async function logout(page, context) {
  await page.goto(`${frontendOrigin}/account`);
  await page.getByRole('button', { name: 'خروج', exact: true }).click();
  await page.locator('#main').getByRole('link', { name: 'ورود', exact: true }).waitFor();
  assert.equal((await context.request.get(`${apiBase}/auth/session`)).status(), 401);
}

const atStep = (page, value) => page.waitForURL(url => url.searchParams.get('step') === value, { timeout: 5000 });
async function heading(page, name) { await page.getByRole('heading', { name, exact: true }).waitFor(); }
async function pick(page, role, name) {
  const control = page.getByRole(role, { name });
  if (!(await control.isChecked())) await control.locator('xpath=..').click();
  assert.equal(await control.isChecked(), true, `${name} should be chosen`);
}
const isChosen = (page, role, name) => page.getByRole(role, { name }).isChecked();
async function next(page, nextHeading, button = 'ادامه') {
  await page.getByRole('button', { name: button, exact: true }).click();
  await heading(page, nextHeading);
}
async function resultNotes(page) {
  return page.locator('.guided-result-layers').evaluate(root => Array.from(root.querySelectorAll('.guided-result-layer[data-layer]')).flatMap(section =>
    Array.from(section.querySelectorAll('li[data-note-id]'), (row, position) => ({ note_id: row.getAttribute('data-note-id'), layer: section.getAttribute('data-layer'), position }))));
}
async function composition(page) {
  await page.locator('#studio-panel-0[data-note-status="ready"]').waitFor({ state: 'attached' });
  // Phones show one panel at a time behind tabs; wide screens show all panels.
  const tab = page.getByRole('tablist', { name: 'گام‌های استودیو' }).getByRole('tab', { name: /ترکیب/ });
  if (await tab.isVisible() && await tab.getAttribute('aria-selected') !== 'true') await tab.click();
  await page.locator('#studio-panel-1').waitFor({ state: 'visible' });
  return page.locator('#studio-panel-1').evaluate(panel => ({
    name: panel.querySelector('input[aria-label="نام مفهوم"]').value,
    notes: Array.from(panel.querySelectorAll('.composition-layer[data-layer]')).flatMap(section =>
      Array.from(section.querySelectorAll('.composition-note'), (row, position) => ({ note_id: row.getAttribute('data-selected-note-id'), layer: section.getAttribute('data-layer'), position }))),
  }));
}
const canonical = notes => [...notes].map(({ note_id, layer, position }) => ({ note_id: note_id.toLowerCase(), layer, position })).sort((a, b) => `${a.layer}${a.position}`.localeCompare(`${b.layer}${b.position}`));
const guideStores = page => page.evaluate(() => Object.fromEntries(Object.keys(sessionStorage).filter(key => key.startsWith('aroman-guided-v1:')).map(key => [key, JSON.parse(sessionStorage.getItem(key))])));

/** The Guided result hands off to Creative Studio and never saves on its own. */
async function assertResultOnlyHandsOff(page, writes, expectedWrites, where) {
  const actions = page.getByRole('region', { name: 'ترکیب را به سلیقهٔ خودتان بچینید' }).getByRole('button');
  assert.deepEqual((await actions.allTextContents()).map(text => text.trim()), ['رفتن به استودیوی خلاق', 'مرور پاسخ‌ها', 'شروع دوباره'], `${where}: Continue in Creative Studio is the action`);
  assert.equal(await page.getByRole('button', { name: /ذخیره/ }).count(), 0, `${where}: no Save button`);
  assert.deepEqual(writes, expectedWrites, `${where}: no concept write`);
}

async function journey(browser, width, height, accountA, accountB) {
  const label = `${width}px`;
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const report = watchPage(page, (status, url) => {
    const path = new URL(url).pathname;
    return (status === 401 && ['/api/v1/auth/session', '/api/v1/users/me'].includes(path)) || (status === 403 && path === '/api/v1/auth/session');
  }, (request, reason) => isExpectedAbortedSessionGet(request, reason, apiBase));
  const writes = [];
  page.on('request', request => { const path = new URL(request.url()).pathname; if (path.startsWith(conceptPath) && request.method() !== 'GET') writes.push(`${request.method()} ${path}`); });

  // 1. Guide: mood from Home, step in the address, refresh and Back keep answers and step.
  await page.goto(`${frontendOrigin}/studio/guided?feeling=calm`);
  await heading(page, 'حال‌وهوای شما');
  await page.waitForURL(url => url.searchParams.get('step') === '1');
  assert.equal(await isChosen(page, 'radio', /آرام و آسوده/), true, 'Home mood is set');
  await next(page, 'جهان‌های رایحه');
  await atStep(page, '2');
  await pick(page, 'checkbox', /گلی/);
  await next(page, 'دمای حسی');
  await pick(page, 'radio', /نرم و متعادل/);
  await atStep(page, '3');
  await page.reload();
  await heading(page, 'دمای حسی');
  assert.equal(await isChosen(page, 'radio', /نرم و متعادل/), true, 'refresh keeps the step and answer');
  await page.goBack();
  await heading(page, 'جهان‌های رایحه');
  assert.equal(await isChosen(page, 'checkbox', /گلی/), true, 'Back keeps the previous answer');
  await page.goForward();
  await heading(page, 'دمای حسی');
  await next(page, 'یک تصویر برای خیال');
  await pick(page, 'radio', /گوشه‌ای پر از گل/);
  await next(page, 'نت‌هایی که به دلتان می‌نشینند');
  await page.getByRole('button', { name: /فعلاً انتخابی ندارم/ }).click();
  await next(page, 'بازبینی و میزان کشف');
  await pick(page, 'radio', /کمی آشنا، کمی تازه/);
  await page.getByLabel('برای این تصویر چه نامی دوست دارید؟').fill(`راه ${width}`);
  await next(page, 'این تصویرِ رایحهٔ شماست', 'دیدن پیشنهاد من');
  await atStep(page, 'result');
  const suggested = await resultNotes(page);
  assert.ok(suggested.length >= 3, 'recommendation has notes');
  await page.reload();
  await heading(page, 'این تصویرِ رایحهٔ شماست');
  assert.deepEqual(await resultNotes(page), suggested, 'refresh rebuilds the same recommendation');
  await assertResultOnlyHandsOff(page, writes, [], `${label} guest result`);
  console.log(`${label} guide PASS: Home mood, step addresses, refresh, Back and Forward, rebuilt recommendation`);

  // 2. Into Creative Studio, sign in, save explicitly, then refresh, reopen and edit the same concept.
  await page.getByRole('button', { name: 'رفتن به استودیوی خلاق', exact: true }).click();
  await page.waitForURL(`${frontendOrigin}/studio/creative?from=guided`);
  const imported = await composition(page);
  assert.equal(imported.name, `راه ${width}`);
  assert.deepEqual(writes, [], 'the handoff to Creative Studio saves nothing');
  assert.deepEqual(canonical(imported.notes), canonical(suggested), 'same notes, layers and order');
  const save = page.locator('button.studio-save-top');
  await save.click();
  const loginDialog = page.getByRole('dialog', { name: 'ورود برای ذخیره' });
  await loginDialog.waitFor();
  await login(page, loginDialog, accountA);
  await loginDialog.waitFor({ state: 'detached' });
  assert.deepEqual(writes, [], 'opening sign-in and signing in save nothing');
  assert.deepEqual(canonical((await composition(page)).notes), canonical(suggested), 'same work after sign-in');
  const created = page.waitForResponse(r => new URL(r.url()).pathname === conceptPath && r.request().method() === 'POST');
  await save.click();
  const createdResponse = await created;
  assert.equal(createdResponse.status(), 201);
  const { id } = await createdResponse.json();
  const savedHref = `${frontendOrigin}/studio/creative?concept=${id}`;
  await page.waitForURL(savedHref);
  assert.ok(new URL(page.url()).searchParams.get('concept') === id, 'the address carries the new concept ID');
  assert.deepEqual(writes, [`POST ${conceptPath}`], 'the first explicit save creates exactly one concept');
  await page.getByText('مفهوم رایحه با موفقیت ذخیره شد.', { exact: true }).waitFor();
  await page.reload();
  await page.waitForFunction(name => document.querySelector('#studio-panel-1 input[aria-label="نام مفهوم"]')?.value === name, `راه ${width}`);
  assert.deepEqual(canonical((await composition(page)).notes), canonical(suggested), 'refresh opens the saved concept');
  await page.goto(`${frontendOrigin}/account`);
  await page.locator(`a[href="/studio/creative?concept=${encodeURIComponent(id)}"]`).click();
  await page.waitForURL(savedHref);
  await composition(page);
  await page.waitForFunction(name => document.querySelector('#studio-panel-1 input[aria-label="نام مفهوم"]')?.value === name, `راه ${width}`);
  await page.locator('#studio-panel-1').getByRole('textbox', { name: 'نام مفهوم', exact: true }).fill(`راه ${width}، دوم`);
  const updated = page.waitForResponse(r => new URL(r.url()).pathname === `${conceptPath}/${id}` && r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'ذخیره تغییرات' }).first().click();
  assert.equal((await updated).status(), 200);
  await page.getByText('مفهوم رایحه با موفقیت ذخیره شد.', { exact: true }).waitFor();
  assert.equal(page.url(), savedHref, 'the address stays on the same concept');
  await page.reload();
  await page.waitForFunction(name => document.querySelector('#studio-panel-1 input[aria-label="نام مفهوم"]')?.value === name, `راه ${width}، دوم`);
  const list = await (await context.request.get(`${apiBase}/fragrance-concepts`)).json();
  assert.deepEqual(list.map(item => [item.id, item.name]), [[id, `راه ${width}، دوم`]], 'one concept, updated in place');
  const savedWrites = [`POST ${conceptPath}`, `PUT ${conceptPath}/${id}`];
  assert.deepEqual(writes, savedWrites, 'reopening and editing update the same ID');
  await checkLayout(page, `${label} reopened concept`);
  console.log(`${label} save PASS: OTP returns to the same work, one POST, concept address after first save, refresh, reopen and edit hit ${id}`);

  // 3. A's guide at step 3, a guest guide at step 2, then A signs in again.
  await page.goto(`${frontendOrigin}/studio/guided?feeling=confident`);
  await heading(page, 'حال‌وهوای شما');
  assert.equal(await isChosen(page, 'radio', /استوار و باوقار/), true, 'a used guide is replaced by a fresh one');
  await next(page, 'جهان‌های رایحه');
  await pick(page, 'checkbox', /چوبی/);
  await pick(page, 'checkbox', /کهربایی/);
  await next(page, 'دمای حسی');
  await pick(page, 'radio', /گرم و دربرگیرنده/);
  await logout(page, context);
  await page.goto(`${frontendOrigin}/studio/guided?feeling=curious`);
  await heading(page, 'حال‌وهوای شما');
  assert.equal(await isChosen(page, 'radio', /کنجکاو و ماجراجو/), true, 'the guest does not see A’s guide');
  await next(page, 'جهان‌های رایحه');
  await pick(page, 'checkbox', /مرکباتی/);
  await loginFromPage(page, accountA);
  await page.getByRole('heading', { name: 'راهنماهای نیمه‌کاره' }).waitFor();
  assert.deepEqual(writes, savedWrites, 'signing in with a guest guide saves nothing');
  assert.equal(await page.locator('.account-guides li').count(), 2, 'both guides are listed on the Account page');
  await page.goto(`${frontendOrigin}/studio/guided`);
  await heading(page, 'دو راهنمای نیمه‌کاره دارید');
  const choiceText = await page.locator('.guided-resume-choice').innerText();
  assert.ok(choiceText.includes('مرحلهٔ ۳ از ۶، دمای حسی · استوار و باوقار') && choiceText.includes('مرحلهٔ ۲ از ۶، خانواده‌ها · کنجکاو و ماجراجو'), choiceText);
  await page.getByRole('link', { name: 'فعلاً هیچ‌کدام' }).click();
  await page.waitForURL(`${frontendOrigin}/`);
  await page.goto(`${frontendOrigin}/studio/guided?step=3`);
  await heading(page, 'دو راهنمای نیمه‌کاره دارید');
  await page.reload();
  await heading(page, 'دو راهنمای نیمه‌کاره دارید');
  await page.getByRole('button', { name: 'ادامهٔ راهنمای مهمان', exact: true }).click();
  await heading(page, 'جهان‌های رایحه');
  assert.equal(await isChosen(page, 'checkbox', /مرکباتی/), true, 'guest guide opens at step 2 with its answer');
  await page.reload();
  await heading(page, 'جهان‌های رایحه');
  await page.goto(`${frontendOrigin}/account`);
  await page.getByRole('link', { name: /ادامهٔ راهنمای حساب، مرحلهٔ ۳ از ۶/ }).click();
  await heading(page, 'دمای حسی');
  assert.equal(await isChosen(page, 'radio', /گرم و دربرگیرنده/), true, 'account guide opens at step 3 with its answer');
  await page.goto(`${frontendOrigin}/studio/guided?step=2`);
  await heading(page, 'جهان‌های رایحه');
  assert.equal(await isChosen(page, 'checkbox', /چوبی/) && await isChosen(page, 'checkbox', /کهربایی/), true, 'its earlier answers too');
  await checkLayout(page, `${label} account guide`);
  console.log(`${label} two guides PASS: both kept after OTP, choice on entry, dismissal and refresh keep both, guest at step 2, account at step 3 from Account`);

  // 4. Switching accounts: B sees neither of A’s guides, A gets them back.
  await logout(page, context);
  await page.goto(`${frontendOrigin}/studio/guided`);
  await heading(page, 'حال‌وهوای شما');
  assert.equal(await page.getByRole('radio', { checked: true }).count(), 0, 'signed out: a fresh guest guide');
  await loginFromPage(page, accountB);
  assert.deepEqual(writes, savedWrites, 'signing in as B saves nothing');
  assert.equal(await page.getByRole('heading', { name: 'راهنماهای نیمه‌کاره' }).count(), 0, 'B has no unfinished guides');
  await page.goto(`${frontendOrigin}/studio/guided`);
  await heading(page, 'حال‌وهوای شما');
  assert.equal(await page.getByRole('radio', { checked: true }).count(), 0, 'B starts clean');
  assert.equal((await (await context.request.get(`${apiBase}/fragrance-concepts`)).json()).length, 0, 'B cannot see A’s concept');
  const stores = await guideStores(page);
  const aKey = Object.keys(stores).find(key => key.startsWith('aroman-guided-v1:user:') && stores[key].guides.length >= 2);
  const bKey = Object.keys(stores).find(key => key !== aKey && key.startsWith('aroman-guided-v1:user:'));
  assert.ok(aKey && bKey, JSON.stringify(Object.keys(stores)));
  assert.equal(stores[bKey].guides.some(guide => stores[aKey].guides.some(other => other.id === guide.id)), false, 'no guide is shared');
  await logout(page, context);
  await loginFromPage(page, accountA);
  await page.getByRole('heading', { name: 'راهنماهای نیمه‌کاره' }).waitFor();
  assert.deepEqual(writes, savedWrites, 'signing A back in saves nothing');
  assert.equal(await page.locator('.account-guides li').count(), 2, 'A gets both guides back');
  await page.goto(`${frontendOrigin}/studio/guided`);
  await heading(page, 'جهان‌های رایحه');
  assert.equal(await isChosen(page, 'checkbox', /چوبی/) && await isChosen(page, 'checkbox', /کهربایی/), true, 'A’s open guide, at the step A last visited');
  await page.goto(`${frontendOrigin}/studio/guided?step=3`);
  await heading(page, 'دمای حسی');
  assert.equal(await isChosen(page, 'radio', /گرم و دربرگیرنده/), true, 'with every later answer kept');
  console.log(`${label} switching PASS: signed out and B see nothing of A; A gets both guides back`);

  // 5. Signed in, A finishes the open guide: the result only hands off, and nothing is saved until Creative Save.
  await next(page, 'یک تصویر برای خیال');
  await pick(page, 'radio', /گوشه‌ای پر از گل/);
  await next(page, 'نت‌هایی که به دلتان می‌نشینند');
  await page.getByRole('button', { name: /فعلاً انتخابی ندارم/ }).click();
  await next(page, 'بازبینی و میزان کشف');
  await pick(page, 'radio', /کمی آشنا، کمی تازه/);
  await next(page, 'این تصویرِ رایحهٔ شماست', 'دیدن پیشنهاد من');
  await atStep(page, 'result');
  const signedInSuggested = await resultNotes(page);
  await assertResultOnlyHandsOff(page, writes, savedWrites, `${label} signed-in result`);
  await page.reload();
  await heading(page, 'این تصویرِ رایحهٔ شماست');
  await assertResultOnlyHandsOff(page, writes, savedWrites, `${label} signed-in result after refresh`);
  await page.getByRole('button', { name: 'رفتن به استودیوی خلاق', exact: true }).click();
  await page.waitForURL(`${frontendOrigin}/studio/creative?from=guided`);
  assert.deepEqual(canonical((await composition(page)).notes), canonical(signedInSuggested), 'signed-in handoff carries the same notes');
  assert.deepEqual(writes, savedWrites, 'the signed-in handoff saves nothing');
  const signedInList = await (await context.request.get(`${apiBase}/fragrance-concepts`)).json();
  assert.deepEqual(signedInList.map(item => item.id), [id], 'still only the one saved concept');
  console.log(`${label} result PASS: guest and signed-in results offer only Continue in Creative Studio; result, refresh, handoff and every sign-in made no concept write`);

  assertNoBrowserErrors(report, `${label} guide-return`);
  await context.close();
}

const browser = await openBrowser();
try {
  await journey(browser, 390, 844, { mobile: '09121230001', e164: '+989121230001' }, { mobile: '09121230002', e164: '+989121230002' });
  await journey(browser, 1440, 900, { mobile: '09121230003', e164: '+989121230003' }, { mobile: '09121230004', e164: '+989121230004' });
  console.log('Guide-return journey PASS at 390px and 1440px');
} finally {
  await browser.close();
}
