import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { apiBase, assertNoBrowserErrors, checkLayout, isExpectedAbortedSessionGet, watchPage } from './browser-utils.mjs';

const frontendOrigin = process.env.FRONTEND_ORIGIN;
assert.ok(frontendOrigin && process.env.AROMAN_TEST_DB_MODE === 'sqlite', 'Start the reference preview and pass its printed URLs.');
const screenshotRoot = resolve(process.env.AROMAN_REDESIGN_SCREENSHOT_DIR || '/tmp/aroman-ui-redesign-review');
await mkdir(screenshotRoot, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--no-proxy-server'],
});

try {
  for (const viewport of [
    { name: 'desktop', width: 1440, height: 1000 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    const mobile = viewport.width < 500;
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    const report = watchPage(
      page,
      (status, url) => status === 401 && ['/api/v1/auth/session', '/api/v1/users/me'].includes(new URL(url).pathname),
      (request, reason) => isExpectedAbortedSessionGet(request, reason, apiBase),
    );

    await page.goto(frontendOrigin, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { level: 1, name: /شبیه شماست/ }).waitFor();
    await page.getByRole('link', { name: /مرور عطرها/ }).waitFor();
    await page.getByRole('link', { name: /پیشنهاد بر پایهٔ سلیقهٔ من/ }).waitFor();
    await checkLayout(page, `${viewport.name} homepage`);
    await page.screenshot({ path: resolve(screenshotRoot, `${viewport.name}-home.png`), fullPage: true });

    const familyResponse = await context.request.get(`${apiBase}/fragrance-families?limit=100`);
    assert.equal(familyResponse.status(), 200);
    const family = (await familyResponse.json()).find(item => item.slug === 'woody');
    assert.ok(family, 'Reference taxonomy includes the woody family');

    await page.goto(`${frontendOrigin}/shop`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { level: 1, name: 'رایحه را انتخاب کنید' }).waitFor();
    if (mobile) await page.getByRole('button', { name: 'فیلتر برند و خانواده' }).click();
    const catalogSearch = page.getByRole('search', { name: 'جستجو و فیلتر محصولات' });
    await catalogSearch.getByLabel('خانوادهٔ رایحه').selectOption(family.id);
    await catalogSearch.getByRole('button', { name: 'اعمال فیلتر' }).click();
    await page.waitForURL(url => url.pathname === '/shop' && url.searchParams.get('family_id') === family.id);
    await page.locator('.product-editorial-card').waitFor();
    assert.equal(await page.locator('.product-editorial-card').count(), 1);
    await page.getByRole('heading', { name: 'لالیک مشکی (انکر نویر)', exact: true }).waitFor();
    await checkLayout(page, `${viewport.name} filtered catalog`);

    if (mobile) {
      await page.evaluate(() => scrollTo(0, 320));
      const toolbar = await page.locator('.catalog-control-toolbar').boundingBox();
      const header = await page.locator('.site-header').boundingBox();
      assert.ok(toolbar && header && toolbar.y >= header.height - 1 && toolbar.y < header.height + 12,
        `Search and filters should remain reachable below the sticky header: ${JSON.stringify({ toolbar, header })}`);
      await page.evaluate(() => scrollTo(0, 0));
    }
    await page.screenshot({ path: resolve(screenshotRoot, `${viewport.name}-catalog.png`), fullPage: true });

    const detailHref = await page.locator('.product-editorial-card a[href*="/shop/"]').getAttribute('href');
    assert.ok(detailHref?.includes(`family_id=${family.id}`), 'Product card keeps active catalog filters in its detail URL');
    await page.locator(`.product-editorial-card a[href="${detailHref}"]`).click();
    await page.getByRole('heading', { level: 1, name: 'لالیک مشکی (انکر نویر)', exact: true }).waitFor();
    await page.getByText('خانوادهٔ رایحه', { exact: true }).waitFor();
    await page.getByText('غلظت و حجم', { exact: true }).waitFor();
    await page.getByText('ادو تویلت', { exact: true }).waitFor();
    await page.getByText('100 میلی‌لیتر', { exact: true }).waitFor();
    await page.getByText('تصویر مفهومی؛ تصویر واقعی محصول در دسترس نیست', { exact: true }).waitFor();
    const returnLink = page.locator('.product-backlink');
    assert.match(await returnLink.getAttribute('href'), new RegExp(`family_id=${family.id}`));
    await checkLayout(page, `${viewport.name} fragrance detail`);
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: resolve(screenshotRoot, `${viewport.name}-detail.png`), fullPage: true });
    await returnLink.click();
    await page.waitForURL(url => url.pathname === '/shop' && url.searchParams.get('family_id') === family.id);
    await page.locator('.product-editorial-card').waitFor();
    assert.equal(await page.locator('.product-editorial-card').count(), 1);

    assertNoBrowserErrors(report, `${viewport.name} storefront walkthrough`);
    await context.close();
    console.log(`PASS ${viewport.name}: homepage, filtered catalog, detail, filter-preserving return, RTL overflow`);
  }
  console.log(`Screenshots saved under ${screenshotRoot}`);
} finally {
  await browser.close();
}
