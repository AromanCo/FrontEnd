// Home and Guide visual slice on the real stack: Home → Guide → step 3 → Home → resume with the same answers,
// then two unfinished guides after sign-in reach the existing chooser from Home's single resume link.
// Started by `real-stack-runner.mjs visual-slice` (Next.js + FastAPI + SQLite + FakeSMS). Screenshots at 390px and 1440px.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { resolve } from 'node:path';
import { openBrowser, watchPage, assertNoBrowserErrors, checkLayout, isExpectedAbortedSessionGet } from './browser-utils.mjs';

const frontendOrigin = process.env.FRONTEND_ORIGIN;
const apiBase = process.env.NEXT_PUBLIC_AROMAN_API_BASE_URL;
const privateSocket = process.env.AROMAN_TEST_OTP_SOCKET;
assert.ok(frontendOrigin && apiBase && privateSocket && process.env.AROMAN_TEST_DB_MODE === 'sqlite');
const shots = resolve(process.env.VISUAL_SHOTS_DIR ?? '../visual-shots');
await mkdir(shots, { recursive: true });
const lastChallenge = new Map();

function privateOtp(e164) {
  return new Promise((done, fail) => {
    const socket = createConnection(privateSocket);
    let body = '';
    socket.setTimeout(5000, () => socket.destroy(new Error('Private FakeSMS IPC timed out')));
    socket.on('connect', () => socket.write(`${e164}\n`));
    socket.on('data', chunk => { body += chunk.toString(); if (body.includes('\n')) socket.end(); });
    socket.on('end', () => { try { const { code } = JSON.parse(body); assert.match(code, /^\d{6}$/); done(code); } catch (error) { fail(error); } });
    socket.on('error', fail);
  });
}
async function loginFromPage(page, account) {
  // The pinned Backend allows one code per number per minute.
  const waitMs = 62_000 - (Date.now() - (lastChallenge.get(account.mobile) ?? 0));
  if (waitMs > 0) await new Promise(done => setTimeout(done, waitMs));
  await page.goto(`${frontendOrigin}/login`);
  await page.getByLabel('شماره موبایل').fill(account.mobile);
  const challenge = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/auth/challenges' && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'دریافت کد' }).click();
  assert.equal((await challenge).status(), 202);
  lastChallenge.set(account.mobile, Date.now());
  await page.getByLabel('کد شش رقمی').fill(await privateOtp(account.e164));
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  await page.waitForURL(`${frontendOrigin}/account`);
}
async function logout(page) {
  await page.goto(`${frontendOrigin}/account`);
  await page.getByRole('button', { name: 'خروج', exact: true }).click();
  await page.locator('#main').getByRole('link', { name: 'ورود', exact: true }).waitFor();
}

const heading = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor();
const atStep = (page, value) => page.waitForURL(url => url.searchParams.get('step') === value, { timeout: 8000 });
const isChosen = (page, role, name) => page.getByRole(role, { name }).isChecked();
async function pick(page, role, name) {
  const control = page.getByRole(role, { name });
  if (!(await control.isChecked())) await control.locator('xpath=..').click();
  assert.equal(await control.isChecked(), true, `${name} should be chosen`);
}
async function next(page, nextHeading, button = 'ادامه') {
  await page.getByRole('button', { name: button, exact: true }).click();
  await heading(page, nextHeading);
}
const shot = (page, name, fullPage = false) => page.screenshot({ path: `${shots}/${name}.png`, fullPage, animations: 'disabled' });
const resume = page => page.getByRole('link', { name: 'ادامهٔ راهنما', exact: true });
async function openHome(page) {
  // Arrive the way a person does: from the header wordmark.
  await page.locator('a.site-wordmark').first().click();
  await page.waitForURL(`${frontendOrigin}/`);
  await heading(page, 'رایحه‌ات را بساز');
}
const actionTop = page => page.getByRole('link', { name: 'شروع ساخت رایحه', exact: true }).evaluate(el => el.getBoundingClientRect().top + window.scrollY);

async function journey(browser, width, height, account) {
  const label = `${width}px`;
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const report = watchPage(page, (status, url) => {
    const path = new URL(url).pathname;
    return (status === 401 && ['/api/v1/auth/session', '/api/v1/users/me'].includes(path)) || (status === 403 && path === '/api/v1/auth/session');
  }, (request, reason) => isExpectedAbortedSessionGet(request, reason, apiBase));

  // 1. Home: one main action into Creative Studio; catalog and Guide one step away; no resume line yet.
  await page.goto(`${frontendOrigin}/`);
  await heading(page, 'رایحه‌ات را بساز');
  assert.equal(await page.getByRole('link', { name: 'شروع ساخت رایحه', exact: true }).getAttribute('href'), '/studio/creative');
  assert.equal(await page.locator('.home-hero-ways').getByRole('link', { name: 'کشف عطرها' }).getAttribute('href'), '/shop');
  assert.equal(await page.locator('.home-hero-ways').getByRole('link', { name: 'راهنمای شش‌گامی' }).getAttribute('href'), '/studio/guided');
  // Count what is on screen: while Home streams, React briefly holds a hidden copy of the hero.
  await page.waitForLoadState('load');
  assert.equal(await page.locator('li.home-layer:visible').count(), 3, 'three scent layers');
  await page.waitForTimeout(600);
  assert.equal(await resume(page).count(), 0, 'no unfinished guide, no resume line');
  const actionY = await actionTop(page);
  await checkLayout(page, `${label} Home`);
  await shot(page, `home-${width}`);
  await shot(page, `home-full-${width}`, true);

  // 2. Start the Guide from Home's mood list and reach step 3.
  await page.locator('.home-moods').getByRole('link', { name: 'آرام و آسوده' }).click();
  await heading(page, 'حال‌وهوای شما');
  await atStep(page, '1');
  assert.equal(await isChosen(page, 'radio', /آرام و آسوده/), true, 'the mood from Home is chosen');
  await checkLayout(page, `${label} Guide step 1`);
  await shot(page, `guide-step1-${width}`);
  await next(page, 'جهان‌های رایحه');
  await pick(page, 'checkbox', /گلی/);
  await pick(page, 'checkbox', /چوبی/);
  await checkLayout(page, `${label} Guide step 2`);
  await shot(page, `guide-step2-${width}`);
  await next(page, 'دمای حسی');
  await pick(page, 'radio', /نرم و متعادل/);
  await atStep(page, '3');
  await shot(page, `guide-step3-${width}`);

  // 3. Back to Home: one resume line under the main action, which has not moved.
  await openHome(page);
  await resume(page).waitFor();
  assert.equal(await page.locator('#home-resume-detail').innerText(), 'مرحلهٔ ۳ از ۶، دمای حسی · آرام و آسوده');
  assert.equal(await resume(page).count(), 1, 'exactly one resume link');
  assert.equal(Math.round(await actionTop(page)), Math.round(actionY), 'the main action keeps its place');
  await shot(page, `home-resume-${width}`);

  // 4. Resume: same step, same answers. Browser Back moves one step inside the guide; refresh and Forward keep the step and answers.
  await resume(page).click();
  await heading(page, 'دمای حسی');
  await atStep(page, '3');
  assert.equal(await isChosen(page, 'radio', /نرم و متعادل/), true, 'warmth kept');
  await page.getByRole('button', { name: 'بازبینی مرحلهٔ خانواده‌ها' }).click();
  await heading(page, 'جهان‌های رایحه');
  assert.equal(await isChosen(page, 'checkbox', /گلی/) && await isChosen(page, 'checkbox', /چوبی/), true, 'families kept');
  await next(page, 'دمای حسی');
  await atStep(page, '3');
  await next(page, 'یک تصویر برای خیال');
  // The address follows the heading by a frame; Back is pressed once the step is in history.
  await atStep(page, '4');
  await page.goBack();
  await heading(page, 'دمای حسی');
  assert.equal(await isChosen(page, 'radio', /نرم و متعادل/), true, 'warmth kept after Back');
  await page.reload();
  await heading(page, 'دمای حسی');
  assert.equal(await isChosen(page, 'radio', /نرم و متعادل/), true, 'warmth kept after refresh');
  await page.goForward();
  await heading(page, 'یک تصویر برای خیال');

  // 5. Through review to the recommendation; Continue in Creative Studio is its action.
  await pick(page, 'radio', /گوشه‌ای پر از گل/);
  await shot(page, `guide-step4-${width}`);
  await next(page, 'نت‌هایی که به دلتان می‌نشینند');
  await page.getByRole('button', { name: /فعلاً انتخابی ندارم/ }).click();
  await next(page, 'بازبینی و میزان کشف');
  await pick(page, 'radio', /کمی آشنا، کمی تازه/);
  await checkLayout(page, `${label} Guide review`);
  await shot(page, `guide-review-${width}`);
  await next(page, 'این تصویرِ رایحهٔ شماست', 'دیدن پیشنهاد من');
  await atStep(page, 'result');
  assert.equal(await page.getByRole('button', { name: /ذخیره/ }).count(), 0, 'no save on the recommendation');
  await page.getByRole('button', { name: 'رفتن به استودیوی خلاق', exact: true }).waitFor();
  await checkLayout(page, `${label} recommendation`);
  await shot(page, `guide-result-${width}`);
  await shot(page, `guide-result-full-${width}`, true);
  await page.getByRole('button', { name: 'رفتن به استودیوی خلاق', exact: true }).click();
  await page.waitForURL(`${frontendOrigin}/studio/creative?from=guided`);
  await openHome(page);
  await page.waitForTimeout(600);
  assert.equal(await resume(page).count(), 0, 'a guide taken to the studio is finished');
  console.log(`${label} home and guide PASS: hero, Home → step 3 → Home → resume with the same answers, Back, refresh, recommendation, handoff`);

  // 6. Two unfinished guides: the account's at step 3, a guest's at step 2, then sign in again.
  await loginFromPage(page, account);
  await openHome(page);
  await page.locator('.home-moods').getByRole('link', { name: 'استوار و باوقار' }).click();
  await heading(page, 'حال‌وهوای شما');
  await next(page, 'جهان‌های رایحه');
  await pick(page, 'checkbox', /چوبی/);
  await next(page, 'دمای حسی');
  await pick(page, 'radio', /گرم و دربرگیرنده/);
  await atStep(page, '3');
  await logout(page);
  await openHome(page);
  await page.waitForTimeout(600);
  assert.equal(await resume(page).count(), 0, 'signed out: the account guide is not offered to the guest');
  await page.locator('.home-moods').getByRole('link', { name: 'کنجکاو و ماجراجو' }).click();
  await heading(page, 'حال‌وهوای شما');
  await next(page, 'جهان‌های رایحه');
  await pick(page, 'checkbox', /مرکباتی/);
  await atStep(page, '2');
  await loginFromPage(page, account);
  await openHome(page);
  await resume(page).waitFor();
  assert.equal(await page.locator('#home-resume-detail').innerText(), 'دو راهنمای نیمه‌کاره داری. انتخاب کن کدام را ادامه بدهی.');
  assert.equal(Math.round(await actionTop(page)), Math.round(actionY), 'the main action keeps its place');
  await shot(page, `home-two-guides-${width}`);
  await resume(page).click();
  await heading(page, 'دو راهنمای نیمه‌کاره دارید');
  const choice = await page.locator('.guided-resume-choice').innerText();
  assert.ok(choice.includes('مرحلهٔ ۳ از ۶، دمای حسی · استوار و باوقار') && choice.includes('مرحلهٔ ۲ از ۶، خانواده‌ها · کنجکاو و ماجراجو'), choice);
  await checkLayout(page, `${label} chooser`);
  await shot(page, `guide-chooser-${width}`);
  await page.getByRole('button', { name: 'ادامهٔ راهنمای مهمان', exact: true }).click();
  await heading(page, 'جهان‌های رایحه');
  assert.equal(await isChosen(page, 'checkbox', /مرکباتی/), true, 'the guest guide opens at step 2 with its answer');
  await openHome(page);
  await resume(page).waitFor();
  assert.equal(await page.locator('#home-resume-detail').innerText(), 'مرحلهٔ ۲ از ۶، خانواده‌ها · کنجکاو و ماجراجو', 'after the choice, the line resumes the chosen guide');
  console.log(`${label} two guides PASS: account at step 3 and guest at step 2 meet at sign-in; Home's one line opens the chooser; the guest guide resumes at step 2`);

  assertNoBrowserErrors(report, `${label} visual slice`);
  await context.close();
}

const browser = await openBrowser();
try {
  await journey(browser, 390, 844, { mobile: '09121230011', e164: '+989121230011' });
  await journey(browser, 1440, 900, { mobile: '09121230012', e164: '+989121230012' });
  console.log(`Visual slice journey PASS at 390px and 1440px. Screenshots: ${shots}`);
} finally {
  await browser.close();
}
