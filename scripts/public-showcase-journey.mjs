#!/usr/bin/env node
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

const origin = process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:3201';
const apiBase = process.env.NEXT_PUBLIC_AROMAN_API_BASE_URL || '/api/v1';
const catalogOrigin = new URL(apiBase, origin).origin;
const systemChrome = process.env.CHROME_BIN || ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find(existsSync);
const browser = await chromium.launch({ ...(systemChrome ? { executablePath: systemChrome } : {}), headless: true, args: ['--no-sandbox', '--no-proxy-server'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await context.newPage();
const desktopPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
const browserApiRequests = [];
const recordApiRequest = request => {
  const url = new URL(request.url());
  const isDataRequest = ['fetch', 'xhr'].includes(request.resourceType());
  const isWriteRequest = !['GET', 'HEAD'].includes(request.method());
  const isPotentialApiPath = url.pathname.startsWith('/api/') || /\/(?:auth|users|fragrance-concepts|orders)(?:\/|$)/.test(url.pathname);
  if (isWriteRequest || (isDataRequest && url.origin !== new URL(origin).origin) || isPotentialApiPath) {
    browserApiRequests.push({ method: request.method(), origin: url.origin, path: url.pathname });
  }
};
page.on('pageerror', error => errors.push(error.message));
desktopPage.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(`mobile console: ${message.text()} (${message.location().url})`); });
desktopPage.on('console', message => { if (message.type() === 'error') errors.push(`desktop console: ${message.text()} (${message.location().url})`); });
for (const [targetPage, label] of [[page, 'mobile'], [desktopPage, 'desktop']]) {
  targetPage.on('response', response => { if (response.status() >= 400) errors.push(`${label} HTTP ${response.status()} ${response.url()}`); });
}
if (/^https?:\/\//i.test(apiBase)) {
  await page.route(`${apiBase.replace(/\/api\/v1$/, '')}/**`, route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await desktopPage.route(`${apiBase.replace(/\/api\/v1$/, '')}/**`, route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
}
for (const targetPage of [page, desktopPage]) {
  // Chromium probes this conventional path even when the app has no favicon.
  await targetPage.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
}
page.on('request', recordApiRequest);
desktopPage.on('request', recordApiRequest);
async function expectAdvisorControlsVisible(targetPage) {
  const advisor = targetPage.locator('#smart-perfumer');
  await advisor.waitFor({ state: 'visible' });
  await targetPage.waitForFunction(() => document.querySelector('#smart-perfumer details')?.open === true);
  assert.equal(await advisor.locator('details').evaluate(details => details.open), true, 'Smart Perfumer details should be expanded');
  const requestButton = advisor.getByRole('button', { name: 'یک پیشنهاد برای ترکیبم' });
  assert.ok(await requestButton.isVisible(), 'Smart Perfumer request control should be visible');
  assert.ok(await requestButton.isEnabled(), 'Smart Perfumer request control should be enabled');
  assert.equal(await advisor.locator('summary').evaluate(summary => summary === document.activeElement), true, 'Smart Perfumer summary should receive focus after navigation');
}
try {
  for (const [path, heading] of [
    ['/', 'رایحه‌ات را بساز'], ['/shop', 'رایحه را انتخاب کنید'], ['/studio/guided', ''], ['/studio/creative', 'روایت رایحه'],
  ]) {
    const response = await page.goto(new URL(path, origin).href, { waitUntil: 'domcontentloaded' });
    assert.equal(response?.status(), 200, `${path} should be public`);
    if (heading) await page.getByRole('heading', { name: new RegExp(heading) }).waitFor();
  }
  for (const path of ['/login', '/account', '/cart', '/checkout']) {
    const response = await fetch(new URL(path, origin));
    assert.equal(response.status, 404, `${path} must not be directly accessible in public-showcase mode`);
  }
  await page.goto(new URL('/', origin).href);
  await desktopPage.goto(new URL('/', origin).href, { waitUntil: 'domcontentloaded' });
  for (const [homePage, viewport] of [[page, 'mobile'], [desktopPage, 'desktop']]) {
    const paths = homePage.getByRole('navigation', { name: 'راه‌های دیگر' });
    const destinations = ['/shop', '/studio/guided'];
    for (const href of destinations) {
      const link = paths.locator(`a[href="${href}"]`);
      await link.waitFor({ state: 'visible' });
      assert.equal(await link.getAttribute('href'), href, `${viewport} homepage entry should link to ${href}`);
    }

    const firstChoice = homePage.getByRole('navigation', { name: 'شروع راهنما با یک حال‌وهوا' });
    await firstChoice.getByRole('link', { name: 'نزدیک و لطیف', exact: true }).click();
    await homePage.waitForURL(url => url.pathname === '/studio/guided' && url.searchParams.get('feeling') === 'intimate');
    const selected = homePage.locator('input[name="feeling"][value="intimate"]');
    await selected.waitFor({ state: 'attached' });
    assert.ok(await selected.isChecked(), `${viewport} should preserve the homepage choice in Guided`);
    await homePage.locator('label').filter({ has: homePage.locator('input[name="feeling"][value="bright"]') }).click();
    assert.ok(await homePage.locator('input[name="feeling"][value="bright"]').isChecked(), `${viewport} should be able to change the choice`);
    assert.ok(!(await selected.isChecked()), `${viewport} should keep only one choice`);
    await homePage.goto(new URL('/', origin).href);
  }
  for (const href of ['/login', '/account', '/cart', '/checkout']) {
    assert.equal(await desktopPage.locator(`a[href="${href}"]`).count(), 0, `public page chrome must omit ${href}`);
  }
  await page.goto(new URL('/shop', origin).href);
  await page.getByRole('heading', { name: 'محصول ساختگی کاتالوگ عمومی' }).waitFor();
  const shopMain = page.locator('#main');
  const catalogGuidedLink = shopMain.getByRole('link', { name: 'شروع کشف با راهنما', exact: true });
  await catalogGuidedLink.waitFor({ state: 'visible' });
  assert.equal(await catalogGuidedLink.getAttribute('href'), '/studio/guided');
  const filters = shopMain.getByRole('search', { name: 'جستجو و فیلتر محصولات' });
  const filterToggle = filters.locator('.catalog-filter-toggle');
  assert.equal((await filterToggle.innerText()).trim(), 'فیلتر برند و خانواده');
  assert.equal(await filterToggle.getAttribute('aria-expanded'), 'false');
  assert.ok(await filters.getByRole('searchbox').isVisible());
  await filterToggle.click();
  assert.equal(await filterToggle.getAttribute('aria-expanded'), 'true');
  assert.equal((await filterToggle.innerText()).trim(), 'بستن فیلترها');
  await filterToggle.focus();
  await page.keyboard.press('Tab');
  assert.ok(await filters.getByRole('button', { name: 'اعمال فیلتر', exact: true }).evaluate(element => element === document.activeElement));
  await page.keyboard.press('Tab');
  assert.ok(await filters.getByLabel('برند', { exact: true }).evaluate(element => element === document.activeElement));
  await filters.getByLabel('برند', { exact: true }).waitFor({ state: 'visible' });
  await filters.getByLabel(/خانواده.*رایحه/).waitFor({ state: 'visible' });
  await shopMain.locator('.product-detail-link').first().click();
  await page.waitForURL(url => /^\/shop\/[^/]+$/.test(url.pathname));
  const returnToCatalog = shopMain.getByRole('link', { name: 'بازگشت به مجموعه', exact: true });
  await returnToCatalog.waitFor({ state: 'visible' });
  assert.equal(await returnToCatalog.getAttribute('href'), '/shop');
  const nextStep = shopMain.getByRole('region', { name: 'ادامهٔ کشف رایحه' });
  await nextStep.getByRole('link', { name: 'شروع کشف با راهنما', exact: true }).click();
  await page.waitForURL(url => url.pathname === '/studio/guided');
  const desktop = desktopPage.getByRole('navigation', { name: 'ناوبری اصلی' });
  for (const href of ['/shop', '/studio/creative', '/studio/guided', '/studio/creative#smart-perfumer']) {
    assert.ok(await desktop.locator(`a[href="${href}"]`).first().isVisible(), `desktop navigation should expose ${href}`);
  }
  for (const href of ['/login', '/account', '/cart', '/checkout']) assert.equal(await desktop.locator(`a[href="${href}"]`).count(), 0, `desktop navigation must omit ${href}`);
  await desktop.getByRole('link', { name: 'اسمارت پرفیومر' }).click();
  await expectAdvisorControlsVisible(desktopPage);
  const desktopSummary = desktopPage.locator('#smart-perfumer summary');
  await desktopSummary.click();
  await desktopPage.waitForFunction(() => document.querySelector('#smart-perfumer details')?.open === false);
  await desktopSummary.click();
  await desktopPage.waitForFunction(() => document.querySelector('#smart-perfumer details')?.open === true);
  await desktopPage.setViewportSize({ width: 390, height: 844 });
  await desktopPage.getByRole('tab', { name: /نت‌ها/ }).click();
  await desktopPage.getByRole('tab', { name: /ترکیب/ }).click();
  await desktopPage.waitForFunction(() => document.querySelector('#smart-perfumer details')?.open === true);
  await desktopPage.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'باز کردن فهرست' }).click();
  const mobile = page.getByRole('navigation', { name: 'ناوبری موبایل' });
  for (const path of ['/shop', '/studio/creative', '/studio/guided', '/studio/creative#smart-perfumer']) {
    const link = mobile.locator(`a[href="${path}"]`).first();
    assert.ok(await link.isVisible(), `mobile navigation should visibly expose ${path}`);
  }
  for (const href of ['/login', '/account', '/cart', '/checkout']) assert.equal(await page.locator(`a[href="${href}"]`).count(), 0, `public mobile page chrome must omit ${href}`);
  for (const href of ['/login', '/account', '/cart', '/checkout']) assert.equal(await mobile.locator(`a[href="${href}"]`).count(), 0, `mobile navigation must omit ${href}`);
  await mobile.getByRole('link', { name: 'اسمارت پرفیومر' }).click();
  await expectAdvisorControlsVisible(page);
  const mobileSummary = page.locator('#smart-perfumer summary');
  await mobileSummary.click();
  await page.waitForFunction(() => document.querySelector('#smart-perfumer details')?.open === false);
  await mobileSummary.click();
  await page.waitForFunction(() => document.querySelector('#smart-perfumer details')?.open === true);
  await page.goto(new URL('/studio/creative?from=guided', origin).href);
  await page.getByRole('button', { name: 'باز کردن فهرست' }).click();
  await page.getByRole('navigation', { name: 'ناوبری موبایل' }).getByRole('link', { name: 'اسمارت پرفیومر' }).click();
  await expectAdvisorControlsVisible(page);
  assert.equal(new URL(page.url()).searchParams.get('from'), 'guided', 'in-place Smart Perfumer navigation should preserve Guided transfer route context');
  const initialHashPage = await context.newPage();
  initialHashPage.on('pageerror', error => errors.push(error.message));
  initialHashPage.on('console', message => { if (message.type() === 'error') errors.push(`initial-hash console: ${message.text()} (${message.location().url})`); });
  initialHashPage.on('response', response => { if (response.status() >= 400) errors.push(`initial-hash HTTP ${response.status()} ${response.url()}`); });
  initialHashPage.on('request', recordApiRequest);
  await initialHashPage.goto(new URL('/studio/creative?from=guided#smart-perfumer', origin).href, { waitUntil: 'domcontentloaded' });
  await expectAdvisorControlsVisible(initialHashPage);
  assert.equal(new URL(initialHashPage.url()).searchParams.get('from'), 'guided', 'initial hash activation should preserve Guided transfer route context');
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
    const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    assert.ok(dimensions.content <= dimensions.viewport, `horizontal overflow at ${width}px: ${JSON.stringify(dimensions)}`);
  }
  const permittedCatalogRoute = /^\/api\/v1\/(?:brands|fragrance-families|products|fragrance-notes|products\/[0-9a-f-]{36}\/variants)$/i;
  assert.ok(browserApiRequests.length > 0, 'public showcase journey must observe at least one catalog API request');
  assert.ok(browserApiRequests.every(({ method, origin: requestOrigin, path }) => method === 'GET' && requestOrigin === catalogOrigin && permittedCatalogRoute.test(path)), `unexpected browser API requests: ${JSON.stringify(browserApiRequests)}`);
  assert.deepEqual(errors, []);
  console.log(`PASS public showcase browser journey: catalog/studio routes available, excluded pages return 404, desktop/mobile links contain only public catalog and studio navigation; Smart Perfumer and Guided-context checks passed; no horizontal overflow; ${browserApiRequests.length} browser API requests were permitted catalog GETs only.`);
} finally {
  await context.close();
  await desktopPage.close();
  await browser.close();
}
