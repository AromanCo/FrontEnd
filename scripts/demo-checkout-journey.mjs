import assert from 'node:assert/strict';
import { apiBase, assertNoBrowserErrors, frontendOrigin, openBrowser, watchPage } from './browser-utils.mjs';

assert.equal(process.env.AROMAN_TEST_DB_MODE, 'sqlite');
assert.equal(process.env.DEMO_CHECKOUT_ENABLED, 'true');
assert.equal(process.env.DEMO_FIXED_OTP_ENABLED, 'true');

const browser = await openBrowser();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const report = watchPage(page, (status, url) => status === 504
  || (status === 503 && new URL(url).pathname.endsWith('/actions/simulate-payment'))
  || (status === 401 && new URL(url).pathname === '/api/v1/auth/session'));
const orderAttempts = [];
const orderBodies = [];
let firstOrderId;
let createResponseLost = true;
let paymentFailureSent = true;
let paymentResponseLost = true;

await page.route(`${apiBase}/demo-checkout/orders`, async route => {
  if (route.request().method() !== 'POST') return route.continue();
  const body = route.request().postDataJSON();
  orderBodies.push(body);
  assert.deepEqual(Object.keys(body).sort(), ['attempt_id', 'expected_subtotal', 'items'],
    'No card or payment credentials may be sent to the order API');
  orderAttempts.push(body.attempt_id);
  if (!createResponseLost) return route.continue();
  const response = await route.fetch();
  assert.equal(response.status(), 201, 'The first order request must reach the real API');
  firstOrderId = (await response.json()).id;
  createResponseLost = false;
  await route.fulfill({ status: 504, contentType: 'application/json', body: JSON.stringify({ detail: 'Local test simulated a lost response' }) });
});

await page.route(`${apiBase}/demo-checkout/orders/*/actions/simulate-payment`, async route => {
  if (route.request().method() !== 'POST') return route.continue();
  if (paymentFailureSent) {
    paymentFailureSent = false;
    await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Local test simulated payment failure' }) });
    return;
  }
  if (!paymentResponseLost) return route.continue();
  const response = await route.fetch();
  assert.equal(response.status(), 200, 'The first payment request must reach the real API');
  assert.equal((await response.json()).status, 'paid');
  paymentResponseLost = false;
  await route.fulfill({ status: 504, contentType: 'application/json', body: JSON.stringify({ detail: 'Local test simulated a lost payment response' }) });
});

try {
  const mobile = '09990000001';
  await page.goto(`${frontendOrigin}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'ورود به آرومان' }).waitFor();
  await page.getByLabel('شماره موبایل').fill(mobile);
  const challengePromise = page.waitForResponse(response =>
    response.url() === `${apiBase}/auth/challenges` && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'دریافت کد' }).click();
  const challenge = await challengePromise;
  assert.equal(challenge.status(), 202);
  const challengeBody = await challenge.json();
  assert.equal(Object.hasOwn(challengeBody, 'code') || Object.hasOwn(challengeBody, 'otp'), false,
    'Auth API must not disclose the fixed OTP');

  // The local launcher documents this test-only code; enter it through the ordinary form.
  await page.getByLabel('کد شش رقمی').fill('827115');
  const verificationPromise = page.waitForResponse(response =>
    response.url() === `${apiBase}/auth/verify` && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'تأیید و ورود' }).click();
  assert.equal((await verificationPromise).status(), 200);
  await page.waitForURL(`${frontendOrigin}/account`);
  await page.getByText('+989990000001').waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('+989990000001').waitFor();
  assert.equal((await context.request.get(`${apiBase}/auth/session`)).status(), 200,
    'The authenticated session must survive an account refresh');

  const productsResponse = await context.request.get(`${apiBase}/products?limit=100&offset=0`);
  assert.equal(productsResponse.status(), 200);
  const products = await productsResponse.json();
  const product = products.find(item => item.is_demo && item.slug === 'aroman-garden-demo');
  assert.ok(product, 'The priced fictional demo product must exist');
  const variantsResponse = await context.request.get(`${apiBase}/products/${product.id}/variants`);
  assert.equal(variantsResponse.status(), 200);
  const variants = await variantsResponse.json();
  assert.ok(variants.some(item => item.is_demo));

  await page.goto(`${frontendOrigin}/shop`, { waitUntil: 'domcontentloaded' });
  const productCard = page.locator('.product-editorial-card').filter({ hasText: product.name });
  await productCard.getByRole('link').click();
  await page.getByRole('heading', { name: product.name, exact: true }).waitFor();
  await page.getByRole('button', { name: 'افزودن به سبد آزمایشی' }).click();
  await page.getByRole('link', { name: /مشاهده.*سبد آزمایشی/ }).click();
  await page.getByRole('heading', { name: 'سبد آزمایشی' }).waitFor();
  await page.getByRole('status').filter({ hasText: 'جمع سبد' }).waitFor();
  await page.getByRole('link', { name: 'ادامه به تسویه‌حساب' }).click();
  await page.getByRole('heading', { name: 'تسویه‌حساب آزمایشی' }).waitFor();
  await page.getByText(product.name, { exact: false }).first().waitFor();
  await page.getByText(/جمع کل .* ریال/).waitFor();

  const place = page.getByRole('button', { name: 'ثبت سفارش آزمایشی' });
  await place.click();
  await page.getByRole('alert').filter({ hasText: 'با تلاش دوباره، همان درخواست بازیابی می‌شود' }).waitFor();
  await page.getByRole('button', { name: 'ثبت سفارش آزمایشی' }).click();
  await page.getByRole('heading', { name: 'سفارش ثبت‌شده' }).waitFor();
  assert.ok(firstOrderId, 'The backend created an order before the simulated response timeout');
  assert.equal(orderAttempts.length, 2);
  assert.equal(orderAttempts[0], orderAttempts[1], 'Retry must reuse the same idempotency key');
  await page.getByText('0000 0000 0000 0001').waitFor();
  await page.getByText('AROMAN DEMO').waitFor();
  await page.getByText('12/30').waitFor();
  assert.equal(await page.locator('section[aria-label="کارت آزمایشی ثابت"] input').count(), 0,
    'Checkout must not collect payment credentials');

  await page.getByRole('button', { name: 'تأیید پرداخت آزمایشی' }).click();
  await page.getByRole('alert').filter({ hasText: 'نتیجهٔ پرداخت آزمایشی مشخص نشد' }).waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('سفارش در انتظار تأیید پرداخت آزمایشی است.').waitFor();
  assert.equal(await page.locator('section[aria-labelledby="checkout-order-heading"] p bdi').first().textContent(), firstOrderId,
    'A payment failure must resume the same order');
  await page.getByRole('button', { name: 'تأیید پرداخت آزمایشی' }).click();
  await page.getByRole('alert').filter({ hasText: 'نتیجهٔ پرداخت آزمایشی مشخص نشد' }).waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('پرداخت آزمایشی تأیید شد.').waitFor();
  await page.getByRole('link', { name: 'رفتن به سفارش‌های حساب' }).waitFor();

  await page.goto(`${frontendOrigin}/account#demo-orders`, { waitUntil: 'domcontentloaded' });
  const orderCard = page.locator('#demo-orders > ul > li').filter({ hasText: firstOrderId });
  await orderCard.waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  const refreshedOrder = page.locator('#demo-orders > ul > li').filter({ hasText: firstOrderId });
  await refreshedOrder.getByRole('status').filter({ hasText: 'پرداخت آزمایشی تأیید شد' }).waitFor();
  assert.equal(await page.locator('#demo-orders > ul > li').count(), 1, 'Retry must not create a duplicate order');
  assertNoBrowserErrors(report, 'Local demo checkout journey');
  console.log('DEMO CHECKOUT PASS: fixed FakeSMS sign-in, session refresh, one idempotent order, payment-timeout recovery, and paid account history after refresh');
} finally {
  await context.close();
  await browser.close();
}
