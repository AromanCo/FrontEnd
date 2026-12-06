import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GuidedStudio } from '@/components/studio/guided/GuidedStudio';
import { StudioDraftProvider } from '@/lib/studio/draft-transfer';
import { readGuideStore, writeGuideStore, type StoredGuide } from '@/lib/studio/guided/session-store';
import { seedFamilies, seedNotes, uuid } from './guided-fixtures';

const auth = vi.hoisted(() => ({ authEnabled: true, loading: false, user: null as { id: string; mobile_e164: string; role: string } | null }));
const nav = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = { params: new URLSearchParams(), stack: [] as string[] };
  const set = (href: string) => { state.params = new URLSearchParams(href.split('?')[1] ?? ''); listeners.forEach(listener => listener()); };
  return {
    state, subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); },
    push: vi.fn((href: string) => { state.stack.push(href); set(href); }),
    replace: vi.fn((href: string) => { state.stack[state.stack.length - 1] = href; set(href); }),
    open: (href: string) => { state.stack = [href]; set(href); },
    back: () => { state.stack.pop(); set(state.stack[state.stack.length - 1] ?? '/studio/guided'); },
  };
});
vi.mock('next/navigation', async () => {
  const React = await import('react');
  return { useRouter: () => ({ push: nav.push, replace: nav.replace }), useSearchParams: () => React.useSyncExternalStore(nav.subscribe, () => nav.state.params) };
});
vi.mock('next/link', () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => <a href={href} {...props}>{children}</a> }));
vi.mock('@/components/auth/AuthProvider', () => ({ useAuth: () => ({ ...auth, refresh: vi.fn(), logout: vi.fn() }) }));
const api = vi.hoisted(() => ({ families: vi.fn(), notes: vi.fn() }));
vi.mock('@/lib/api/client', async importOriginal => {
  const actual = await importOriginal<typeof import('@/lib/api/client')>();
  return { ...actual, catalog: { ...actual.catalog, families: api.families, notes: api.notes } };
});

const A = { id: uuid(901), mobile_e164: '+989120000001', role: 'customer' };
const B = { id: uuid(902), mobile_e164: '+989120000002', role: 'customer' };
const stored = (id: string, step: number, answers: StoredGuide['answers']): StoredGuide => ({ id, answers, conceptName: 'رایحهٔ من', step, updatedAt: step, done: false });
const view = () => render(<StudioDraftProvider><GuidedStudio /></StudioDraftProvider>);
const heading = (name: string) => screen.findByRole('heading', { name }, { timeout: 3000 });
const next = () => fireEvent.click(screen.getByRole('button', { name: /^ادامه|دیدن پیشنهاد من/ }));
const ACCOUNT_GUIDE = { feeling: 'calm', familyIds: [uuid(3), uuid(4)], temperature: 'warm' };
const GUEST_GUIDE = { feeling: 'curious', familyIds: [uuid(2)] };

describe('Guided Studio keeps each guide per person', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    sessionStorage.clear();
    Object.assign(auth, { authEnabled: true, loading: false, user: null });
    api.families.mockResolvedValue([...seedFamilies]);
    api.notes.mockResolvedValue([...seedNotes]);
    nav.open('/studio/guided');
  });

  it('keeps answers and the exact step through refresh and Back', async () => {
    view();
    await heading('حال‌وهوای شما');
    fireEvent.click(screen.getByRole('radio', { name: /کنجکاو و ماجراجو/ }));
    next();
    await heading('جهان‌های رایحه');
    expect(nav.state.params.get('step')).toBe('2');
    fireEvent.click(screen.getByRole('checkbox', { name: /مرکباتی/ }));
    next();
    await heading('دمای حسی');
    expect(nav.state.params.get('step')).toBe('3');

    cleanup();
    view();
    await heading('دمای حسی');
    act(() => nav.back());
    await heading('جهان‌های رایحه');
    expect(screen.getByRole('checkbox', { name: /مرکباتی/ })).toBeChecked();
    act(() => nav.back());
    await heading('حال‌وهوای شما');
    expect(screen.getByRole('radio', { name: /کنجکاو و ماجراجو/ })).toBeChecked();
  });

  it('opens the first unanswered step when the address points further', async () => {
    writeGuideStore('guest', { activeId: 'g', askId: null, guides: [stored('g', 1, { feeling: 'calm' })] });
    nav.open('/studio/guided?step=5');
    view();
    await heading('جهان‌های رایحه');
    expect(nav.state.params.get('step')).toBe('2');
  });

  it('starts a guide with the mood chosen on Home', async () => {
    nav.open('/studio/guided?feeling=bright');
    view();
    await heading('حال‌وهوای شما');
    expect(screen.getByRole('radio', { name: /سرزنده و روشن/ })).toBeChecked();
    expect(nav.state.params.get('step')).toBe('1');
    expect(nav.state.params.get('feeling')).toBeNull();
  });

  it.each([
    ['ادامهٔ راهنمای حساب', 'دمای حسی', 'account'],
    ['ادامهٔ راهنمای مهمان', 'جهان‌های رایحه', 'guest'],
  ])('offers both guides after sign-in: %s', async (action, expected, id) => {
    writeGuideStore(`user:${A.id}`, { activeId: 'account', askId: null, guides: [stored('account', 2, ACCOUNT_GUIDE)] });
    writeGuideStore('guest', { activeId: 'guest', askId: null, guides: [stored('guest', 1, GUEST_GUIDE)] });
    auth.user = A;
    view();
    await heading('دو راهنمای نیمه‌کاره دارید');
    expect(screen.getByText(/مرحلهٔ ۳ از ۶، دمای حسی · آرام و آسوده/)).toBeInTheDocument();
    expect(screen.getByText(/مرحلهٔ ۲ از ۶، خانواده‌ها · کنجکاو و ماجراجو/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'فعلاً هیچ‌کدام' })).toHaveAttribute('href', '/');
    fireEvent.click(screen.getByRole('button', { name: action }));
    await heading(expected);
    const store = readGuideStore(`user:${A.id}`);
    expect([store.activeId, store.askId, store.guides.length]).toEqual([id, null, 2]);
    expect(readGuideStore('guest').guides).toEqual([]);
  });

  it('keeps both guides when the choice is dismissed or the page reloads', async () => {
    writeGuideStore(`user:${A.id}`, { activeId: 'account', askId: null, guides: [stored('account', 2, ACCOUNT_GUIDE)] });
    writeGuideStore('guest', { activeId: 'guest', askId: null, guides: [stored('guest', 1, GUEST_GUIDE)] });
    auth.user = A;
    view();
    await heading('دو راهنمای نیمه‌کاره دارید');
    cleanup();
    nav.open('/studio/guided?step=3');
    view();
    await heading('دو راهنمای نیمه‌کاره دارید');
    const store = readGuideStore(`user:${A.id}`);
    expect([store.activeId, store.askId]).toEqual(['account', 'guest']);
    expect(store.guides.map(guide => guide.step)).toEqual([2, 1]);
  });

  it('opens a waiting guide from its Account link, at its step', async () => {
    writeGuideStore(`user:${A.id}`, { activeId: 'account', askId: null, guides: [stored('account', 2, ACCOUNT_GUIDE), stored('guest', 1, GUEST_GUIDE)] });
    auth.user = A;
    nav.open('/studio/guided?guide=guest');
    view();
    await heading('جهان‌های رایحه');
    expect(screen.getByRole('checkbox', { name: /مرکباتی/ })).toBeChecked();
    expect(readGuideStore(`user:${A.id}`).activeId).toBe('guest');
  });

  it('never shows one account’s guide to another', async () => {
    writeGuideStore(`user:${A.id}`, { activeId: 'account', askId: null, guides: [stored('account', 2, ACCOUNT_GUIDE)] });
    auth.user = A;
    const { rerender } = view();
    await heading('دمای حسی');
    auth.user = B;
    rerender(<StudioDraftProvider><GuidedStudio /></StudioDraftProvider>);
    await heading('حال‌وهوای شما');
    await waitFor(() => expect(screen.queryByRole('radio', { checked: true })).toBeNull());
    expect(readGuideStore(`user:${A.id}`).guides[0].step).toBe(2);
    expect(readGuideStore(`user:${B.id}`).guides.map(guide => guide.id)).not.toContain('account');
  });
});
