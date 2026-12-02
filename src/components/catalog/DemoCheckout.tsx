'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/components/auth/AuthProvider';
import { LoginForm } from '@/components/auth/LoginForm';
import { Dialog } from '@/components/ui/Dialog';
import {
  clearPlacedCart, type DemoCartItem, type DemoOrderReceipt, quoteDemoCart,
  readDemoCart, readPendingDemoOrder, savePendingDemoOrder, submitDemoOrder,
  listDemoOrders, updateDemoOrder, writeDemoCart,
} from '@/lib/demo-cart';

const number = new Intl.NumberFormat('fa-IR');
type Quote = Awaited<ReturnType<typeof quoteDemoCart>>;
type QuoteState = { items: DemoCartItem[]; attempt: number; quote?: Quote; error?: string };

export function DemoCheckout() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<DemoCartItem[] | null>(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quoteState, setQuoteState] = useState<QuoteState | null>(null);
  const [order, setOrder] = useState<DemoOrderReceipt | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [submitting, setSubmitting] = useState<'order' | 'payment' | null>(null);
  const [error, setError] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const pendingRequest = useRef(false);
  const closeLogin = useCallback(() => setLoginOpen(false), []);

  useEffect(() => {
    const timer = window.setTimeout(() => setItems(readDemoCart()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!items?.length || order) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void quoteDemoCart(items, controller.signal).then(quote => {
        if (!controller.signal.aborted) setQuoteState({ items, attempt: quoteAttempt, quote });
      }).catch(cause => {
        if (controller.signal.aborted) return;
        const message = cause instanceof ApiError && cause.status === 404
          ? 'یکی از گونه‌ها دیگر در کاتالوگ آزمایشی موجود نیست.'
          : 'دریافت مبلغ نهایی انجام نشد.';
        setQuoteState({ items, attempt: quoteAttempt, error: message });
      });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [items, quoteAttempt, order]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    let controller: AbortController | null = null;
    const timer = window.setTimeout(() => {
      if (!user || order) {
        setRestoring(false);
        return;
      }
      let orderId: string | null;
      try { orderId = readPendingDemoOrder(user.id); }
      catch { orderId = null; }
      if (!orderId) {
        setRestoring(false);
        return;
      }
      controller = new AbortController();
      setRestoring(true);
      void listDemoOrders(controller.signal).then(orders => {
        if (!active) return;
        const saved = orders.find(item => item.id === orderId);
        if (saved) {
          setOrder(saved);
          if (saved.status === 'paid') clearPlacedCart(user.id);
        } else {
          setError('سفارش قبلی پیدا نشد. می‌توانید ثبت همان سبد را دوباره بررسی کنید.');
        }
      }).catch(() => {
        if (active && !controller?.signal.aborted) setError('بازیابی سفارش انجام نشد. دوباره تلاش کنید.');
      }).finally(() => {
        if (active) setRestoring(false);
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller?.abort();
    };
  }, [authLoading, user, order]);

  const currentQuote = quoteState?.items === items && quoteState.attempt === quoteAttempt
    ? quoteState
    : null;

  const persistOrder = (receipt: DemoOrderReceipt, userId: string) => {
    savePendingDemoOrder(userId, receipt.id);
    setOrder(receipt);
  };

  const placeOrder = async () => {
    if (!items?.length || !currentQuote?.quote || pendingRequest.current || restoring || authLoading) return;
    if (!user) {
      setLoginOpen(true);
      return;
    }
    pendingRequest.current = true;
    setSubmitting('order');
    setError('');
    try {
      const receipt = await submitDemoOrder(user.id, items, currentQuote.quote.subtotal);
      persistOrder(receipt, user.id);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) setLoginOpen(true);
      if (cause instanceof ApiError && cause.status === 409) {
        setError('مبلغ سفارش تغییر کرده است. مبلغ تازه را بررسی و دوباره تأیید کنید.');
        setQuoteAttempt(value => value + 1);
      } else {
        setError('پاسخ ثبت سفارش دریافت نشد. با تلاش دوباره، همان درخواست بازیابی می‌شود و سفارش تکراری ساخته نمی‌شود.');
      }
    } finally {
      pendingRequest.current = false;
      setSubmitting(null);
    }
  };

  const pay = async () => {
    if (!user || !order || order.status !== 'placed' || pendingRequest.current || authLoading) return;
    pendingRequest.current = true;
    setSubmitting('payment');
    setError('');
    try {
      const updated = await updateDemoOrder(order.id, 'simulate-payment');
      setOrder(updated);
      if (updated.status === 'paid') clearPlacedCart(user.id);
    } catch {
      setError('نتیجهٔ پرداخت آزمایشی مشخص نشد. همان سفارش را دوباره بررسی یا تأیید کنید.');
    } finally {
      pendingRequest.current = false;
      setSubmitting(null);
    }
  };

  const changeCart = (next: DemoCartItem[]) => {
    writeDemoCart(next);
    setItems(next);
    setQuoteState(null);
    setQuoteAttempt(value => value + 1);
    setError('');
  };

  return (
    <div className="container section checkout-page">
      <p className="eyebrow">پیش‌نمایش محلی · پرداخت شبیه‌سازی‌شده</p>
      <h1 className="heading mt-3">تسویه‌حساب آزمایشی</h1>
      <p className="mt-3 max-w-2xl leading-8">این مسیر فقط برای محصولات ساختگی است. اطلاعات کارت یا رمز دریافت و به API ارسال نمی‌شود.</p>

      {error && <p className="mt-5 rounded-xl bg-blush p-4 leading-7" role="alert">{error}</p>}
      {(items === null || authLoading || restoring) && !order && <p className="mt-5" role="status">در حال آماده‌سازی تسویه‌حساب…</p>}

      {order && (
        <section className="card mt-6 p-5 sm:p-7" aria-labelledby="checkout-order-heading">
          <h2 id="checkout-order-heading" className="text-xl font-semibold">سفارش ثبت‌شده</h2>
          <p className="mt-2 [overflow-wrap:anywhere]">شمارهٔ سفارش <bdi>{order.id}</bdi></p>
          <ul className="mt-4 space-y-2">
            {order.items.map(item => <li key={item.variant_id}>{item.product_name} · {item.variant_label} · {number.format(item.quantity)} عدد</li>)}
          </ul>
          <p className="mt-4 text-lg font-semibold">جمع کل {number.format(order.subtotal)} ریال</p>
          <p className="mt-3" role="status">{order.status === 'paid' ? 'پرداخت آزمایشی تأیید شد.' : order.status === 'placed' ? 'سفارش در انتظار تأیید پرداخت آزمایشی است.' : `وضعیت سفارش: ${order.status}`}</p>

          {order.status === 'placed' && <>
            <section className="mt-5 rounded-xl border border-plum/20 bg-white p-4 sm:p-5" aria-label="کارت آزمایشی ثابت">
              <p className="eyebrow">اطلاعات ساختگی برای نمایش · test fixture</p>
              <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                <div><dt className="text-sm text-plum/70">شماره کارت نمایشی</dt><dd className="mt-1 font-semibold"><bdi>0000 0000 0000 0001</bdi></dd></div>
                <div><dt className="text-sm text-plum/70">دارنده</dt><dd className="mt-1 font-semibold">AROMAN DEMO</dd></div>
                <div><dt className="text-sm text-plum/70">انقضا</dt><dd className="mt-1 font-semibold"><bdi>12/30</bdi></dd></div>
              </dl>
              <p className="mt-3 text-sm leading-7">این کارت فقط یک fixture است؛ هیچ شماره کارت، CVV یا رمز پرداختی وارد نکنید.</p>
            </section>
            <button type="button" className="btn btn-primary mt-5 w-full sm:w-auto" disabled={submitting !== null} onClick={() => void pay()}>
              {submitting === 'payment' ? 'در حال تأیید…' : 'تأیید پرداخت آزمایشی'}
            </button>
          </>}
          {order.status === 'paid' && <Link className="btn btn-primary mt-5" href="/account#demo-orders">رفتن به سفارش‌های حساب</Link>}
        </section>
      )}

      {!order && items?.length === 0 && !restoring && (
        <section className="card mt-6 p-5">
          <p>سبد آزمایشی خالی است.</p>
          <Link className="btn btn-primary mt-4" href="/shop">بازگشت به کاتالوگ</Link>
        </section>
      )}

      {!order && !!items?.length && (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section aria-labelledby="checkout-items-heading">
            <h2 id="checkout-items-heading" className="text-xl font-semibold">مرور اقلام</h2>
            <ul className="mt-3 space-y-3">
              {items.map(item => {
                const line = currentQuote?.quote?.items.find(entry => entry.variant_id === item.variant_id);
                return <li className="card flex flex-wrap items-center justify-between gap-3 p-4" key={item.variant_id}>
                  <div className="min-w-0"><p className="font-medium [overflow-wrap:anywhere]">{item.name}</p>
                    {line && <p className="mt-1 text-sm">{number.format(item.quantity)} عدد · {number.format(line.line_total)} ریال</p>}
                  </div>
                  <button type="button" className="btn btn-secondary" disabled={submitting !== null} onClick={() => changeCart(items.filter(entry => entry.variant_id !== item.variant_id))}>حذف</button>
                </li>;
              })}
            </ul>
            <Link className="text-link mt-4 inline-block" href="/cart">بازگشت به سبد</Link>
          </section>

          <section className="card min-w-0 p-5 sm:p-6" aria-labelledby="checkout-summary-heading">
            <h2 id="checkout-summary-heading" className="text-lg font-semibold">مبلغ به ریال</h2>
            {!currentQuote && <p className="mt-3" role="status">در حال دریافت مبلغ نهایی…</p>}
            {currentQuote?.error && <>
              <p className="mt-3" role="alert">{currentQuote.error}</p>
              <button type="button" className="btn btn-secondary mt-3" onClick={() => setQuoteAttempt(value => value + 1)}>محاسبهٔ دوباره</button>
            </>}
            {currentQuote?.quote && <>
              <ul className="mt-3 space-y-2 text-sm">
                {currentQuote.quote.items.map(item => <li className="flex justify-between gap-3" key={item.variant_id}>
                  <span>{item.product_name} · {item.variant_label} × {number.format(item.quantity)}</span>
                  <span className="shrink-0">{number.format(item.line_total)} ریال</span>
                </li>)}
              </ul>
              <p className="mt-4 border-t border-plum/15 pt-4 text-lg font-semibold">جمع کل {number.format(currentQuote.quote.subtotal)} ریال</p>
              <button type="button" className="btn btn-primary mt-5 w-full" disabled={submitting !== null || authLoading} onClick={() => void placeOrder()}>
                {submitting === 'order' ? 'در حال ثبت سفارش…' : user ? 'ثبت سفارش آزمایشی' : 'ورود و ثبت سفارش'}
              </button>
              <p className="mt-3 text-sm leading-7">سفارش فقط با API آزمایشی ثبت می‌شود. هیچ پرداخت واقعی انجام نمی‌شود.</p>
            </>}
          </section>
        </div>
      )}

      {loginOpen && <Dialog title="ورود برای تسویه‌حساب آزمایشی" onClose={closeLogin}>
        <LoginForm onSuccess={closeLogin} />
      </Dialog>}
    </div>
  );
}
