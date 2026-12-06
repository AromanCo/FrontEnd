#!/usr/bin/env node
import assert from 'node:assert/strict';
import { createConnection } from 'node:net';
import {
  apiBase,
  assertNoBrowserErrors,
  checkLayout,
  isExpectedAbortedSessionGet,
  openBrowser,
  watchPage,
} from './browser-utils.mjs';

const frontendOrigin = process.env.FRONTEND_ORIGIN;
const privateSocket = process.env.AROMAN_TEST_OTP_SOCKET;
assert.ok(frontendOrigin && privateSocket, 'Start the local reference preview and pass its printed origin and OTP socket.');
assert.equal(process.env.AROMAN_TEST_DB_MODE, 'sqlite', 'This journey is limited to the disposable reference-preview SQLite DB.');

const fragrances = {
  'lalique-encre-noire-edt': {
    name: 'لالیک مشکی (انکر نویر)', brand: 'لالیک', family: 'woody', label: 'ادو تویلت',
    volumes: [100], description: 'رایحه‌ای چوبی با محوریت وتیور که حال‌وهوایی تیره و خاکی دارد.',
  },
  'chanel-coco-mademoiselle-edp': {
    name: 'شنل کوکو مادمازل', brand: 'شنل', family: 'amber', label: 'ادو پرفیوم',
    volumes: [50, 100], description: 'رایحه‌ای کهربایی و چوبی با تازگی پرتقال، لطافت یاس و رز و پایه‌ای از پاچولی و وتیور.',
  },
  'calvin-klein-ck-one': {
    name: 'کالوین کلاین سی‌کی وان', brand: 'کالوین کلاین', family: 'fresh', label: 'ادو تویلت',
    volumes: [100, 200], description: 'رایحه‌ای تازه برای زنان و مردان، با شروع مرکباتیِ برگاموت و حال‌وهوای چای سبز.',
  },
};
const mobile = '09121234567';
const e164 = '+989121234567';

function privateOtp() {
  return new Promise((resolve, reject) => {
    const socket = createConnection(privateSocket);
    let body = '';
    socket.setTimeout(5000, () => socket.destroy(new Error('Private FakeSMS IPC timed out')));
    socket.on('connect', () => socket.write(`${e164}\n`));
    socket.on('data', chunk => {
      body += chunk.toString();
      if (body.includes('\n')) socket.end();
    });
    socket.on('end', () => {
      try {
        const code = JSON.parse(body).code;
        assert.match(code, /^\d{6}$/);
        resolve(code);
      } catch (error) { reject(error); }
    });
    socket.on('error', reject);
  });
}

async function verifyLogin(page, dialog) {
  await dialog.getByLabel('شماره موبایل').fill(mobile);
  const challengePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/auth/challenges' && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'دریافت کد' }).click();
  const challenge = await challengePromise;
  assert.equal(challenge.status(), 202);
  const body = await challenge.json();
  assert.equal(Object.hasOwn(body, 'code') || Object.hasOwn(body, 'otp'), false);
  await dialog.getByLabel('کد شش رقمی').fill(await privateOtp());
  const verifyPromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/auth/verify' && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'تأیید و ورود' }).click();
  assert.equal((await verifyPromise).status(), 200);
}

const browser = await openBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const report = watchPage(
  page,
  (status, url) => (status === 401 && ['/api/v1/auth/session', '/api/v1/users/me'].includes(new URL(url).pathname))
    || (status === 403 && new URL(url).pathname === '/api/v1/auth/session'),
  (request, reason) => isExpectedAbortedSessionGet(request, reason, apiBase),
);
let creates = 0;
const updates = [];
page.on('request', request => {
  const path = new URL(request.url()).pathname;
  if (request.method() === 'POST' && path === '/api/v1/fragrance-concepts') creates += 1;
  if (request.method() === 'PUT' && /^\/api\/v1\/fragrance-concepts\/[0-9a-f-]+$/i.test(path)) updates.push(path);
});

try {
  const catalogResponse = await context.request.get(`${apiBase}/products?limit=100`);
  assert.equal(catalogResponse.status(), 200);
  const products = await catalogResponse.json();
  assert.deepEqual(products.map(item => item.slug).sort(), Object.keys(fragrances).sort());
  const brandResponse = await context.request.get(`${apiBase}/brands?limit=100`);
  const brands = new Map((await brandResponse.json()).map(item => [item.id, item.name]));
  const familyResponse = await context.request.get(`${apiBase}/fragrance-families?limit=100`);
  const familyList = await familyResponse.json();
  const families = new Map(familyList.map(item => [item.id, item.slug]));
  const woody = familyList.find(item => item.slug === 'woody');
  assert.ok(woody);
  let variantCount = 0;
  for (const product of products) {
    const expected = fragrances[product.slug];
    assert.equal(product.name, expected.name);
    assert.equal(product.description, expected.description);
    assert.equal(brands.get(product.brand_id), expected.brand);
    assert.equal(families.get(product.family_id), expected.family);
    assert.equal(product.is_demo, false);
    const response = await context.request.get(`${apiBase}/products/${product.id}/variants`);
    assert.equal(response.status(), 200);
    const variants = (await response.json()).sort((a, b) => a.volume_ml - b.volume_ml);
    assert.deepEqual(variants.map(item => item.label), expected.volumes.map(() => expected.label));
    assert.deepEqual(variants.map(item => item.volume_ml), expected.volumes);
    assert.ok(variants.every(item => item.is_demo === false));
    variantCount += variants.length;
  }
  assert.equal(variantCount, 5);

  await page.goto(`${frontendOrigin}/shop?family_id=${woody.id}`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: fragrances['lalique-encre-noire-edt'].name, exact: true }).waitFor();
  assert.equal(await page.locator('.product-editorial-card').count(), 1);
  await checkLayout(page, 'Reference catalog family filter');
  const lalique = products.find(item => item.slug === 'lalique-encre-noire-edt');
  await page.locator(`.product-editorial-card a[href^="/shop/${lalique.id}"]`).click();
  await page.getByRole('heading', { name: fragrances['lalique-encre-noire-edt'].name, exact: true }).waitFor();
  const returnLink = page.locator('article.container.section > a.text-link').first();
  assert.match(await returnLink.getAttribute('href'), new RegExp(`family_id=${woody.id}`));
  await returnLink.click();
  await page.waitForURL(url => url.pathname === '/shop' && url.searchParams.get('family_id') === woody.id);
  await page.locator('.product-editorial-card').waitFor();
  assert.equal(await page.locator('.product-editorial-card').count(), 1);

  await page.goto(`${frontendOrigin}/studio/guided`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'حال‌وهوای شما' }).waitFor();
  const selectOption = async (role, name) => {
    const control = page.getByRole(role, { name });
    if (!(await control.isChecked())) await control.locator('xpath=..').click();
    assert.equal(await control.isChecked(), true);
  };
  const continueStep = async heading => {
    await page.getByRole('button', { name: 'ادامه', exact: true }).click();
    await page.getByRole('heading', { name: heading }).waitFor();
  };
  await selectOption('radio', /آرام و آسوده/);
  await continueStep('جهان‌های رایحه');
  await selectOption('checkbox', /گلی/);
  await continueStep('دمای حسی');
  await selectOption('radio', /نرم و متعادل/);
  await continueStep('یک تصویر برای خیال');
  await selectOption('radio', /گوشه‌ای پر از گل/);
  await continueStep('نت‌هایی که به دلتان می‌نشینند');
  await page.getByRole('button', { name: /فعلاً انتخابی ندارم/ }).click();
  await continueStep('بازبینی و میزان کشف');
  await selectOption('radio', /کمی آشنا، کمی تازه/);
  await page.getByRole('button', { name: 'دیدن پیشنهاد من', exact: true }).click();
  await page.getByRole('heading', { name: 'این تصویرِ رایحهٔ شماست' }).waitFor();
  const conceptName = (await page.locator('.guided-result-name').textContent())?.trim();
  assert.ok(conceptName);

  // Round 4.1: the Guided result hands off; the first save is an explicit Creative Studio action.
  assert.equal(await page.getByRole('button', { name: /ذخیره/ }).count(), 0, 'Guided result must not offer Save.');
  await page.getByRole('button', { name: 'رفتن به استودیوی خلاق', exact: true }).click();
  await page.waitForURL(`${frontendOrigin}/studio/creative?from=guided`);
  await page.locator('#studio-panel-0[data-note-status="ready"]').waitFor();
  assert.equal(creates, 0, 'Handoff must not create a concept.');
  const save = page.locator('button.studio-save-top');
  await save.click();
  const loginDialog = page.getByRole('dialog', { name: 'ورود برای ذخیره' });
  await loginDialog.waitFor();
  assert.equal(creates, 0, 'Guest Save must not create a concept.');
  await verifyLogin(page, loginDialog);
  await loginDialog.waitFor({ state: 'detached' });
  await page.getByText('وارد شدید. برای تکمیل ذخیره، دکمه ذخیره مفهوم را بزنید.', { exact: true }).waitFor();
  assert.equal(creates, 0, 'Login must not save without another explicit click.');
  const createResponsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === '/api/v1/fragrance-concepts' && response.request().method() === 'POST');
  await save.click();
  const createResponse = await createResponsePromise;
  assert.equal(createResponse.status(), 201);
  const created = await createResponse.json();
  assert.ok(created.id);
  assert.equal(creates, 1);
  await page.waitForURL(`${frontendOrigin}/studio/creative?concept=${created.id}`);

  await page.goto(`${frontendOrigin}/account`, { waitUntil: 'domcontentloaded' });
  await page.waitForURL(`${frontendOrigin}/account`);
  await page.getByRole('heading', { name: conceptName, exact: true }).waitFor();
  await checkLayout(page, 'Saved concept account view');
  const openLink = page.locator(`a[href="/studio/creative?concept=${encodeURIComponent(created.id)}"]`);
  await openLink.click();
  await page.waitForURL(`${frontendOrigin}/studio/creative?concept=${created.id}`);
  await page.locator('#studio-panel-0[data-note-status="ready"]').waitFor();
  const compositionTab = page.getByRole('tablist', { name: 'گام‌های استودیو' }).getByRole('tab', { name: /ترکیب/ });
  await compositionTab.click();
  const compositionPanel = page.locator('#studio-panel-1[data-active="true"]');
  await compositionPanel.waitFor({ state: 'visible' });
  const nameField = compositionPanel.getByRole('textbox', { name: 'نام مفهوم', exact: true });
  await page.waitForFunction(expected =>
    document.querySelector('#studio-panel-1 input[aria-label="نام مفهوم"]')?.value === expected, conceptName);
  const editedName = `${conceptName.slice(0, 35)} — ویرایش‌شده`;
  await nameField.fill(editedName);
  const updateResponsePromise = page.waitForResponse(response =>
    new URL(response.url()).pathname === `/api/v1/fragrance-concepts/${created.id}` && response.request().method() === 'PUT');
  await page.locator('.studio-save-top').click();
  const updateResponse = await updateResponsePromise;
  assert.equal(updateResponse.status(), 200);
  assert.equal(creates, 1, 'Opening and editing must update rather than create another concept.');
  assert.deepEqual(updates, [`/api/v1/fragrance-concepts/${created.id}`]);
  const persisted = await context.request.get(`${apiBase}/fragrance-concepts/${created.id}`);
  assert.equal(persisted.status(), 200);
  assert.equal((await persisted.json()).name, editedName);
  assertNoBrowserErrors(report, 'Reference-preview account journey');
  console.log('PASS: three-product catalog/filter/back link, FakeSMS login, explicit save, reopen and persisted edit.');
} finally {
  await browser.close();
}
