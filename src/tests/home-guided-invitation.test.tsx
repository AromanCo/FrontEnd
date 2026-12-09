import React from 'react';
import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GuideStore, StoredGuide } from '@/lib/studio/guided/session-store';

const catalogMocks = vi.hoisted(() => ({
  products: vi.fn().mockResolvedValue([]),
  families: vi.fn().mockResolvedValue([]),
}));
const authMock = vi.hoisted(() => ({ authEnabled: true, loading: false, user: null as { id: string } | null }));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
vi.mock('@/lib/api/client', () => ({
  catalog: {
    products: catalogMocks.products,
    families: catalogMocks.families,
  },
}));
vi.mock('@/components/auth/AuthProvider', () => ({ useAuth: () => authMock }));

import Home from '@/app/page';
import { ResumeGuideLink, resumeTarget } from '@/components/home/ResumeGuideLink';

const guide = (id: string, step: number, answers: Record<string, unknown>, done = false): StoredGuide => ({ id, answers, conceptName: '', step, updatedAt: step, done });
const calmAtWarmth = guide('g-calm', 2, { feeling: 'calm', familyIds: ['f1'] });
const curiousAtFamilies = guide('g-curious', 1, { feeling: 'curious' });

beforeEach(() => {
  sessionStorage.clear();
  authMock.user = null;
  authMock.loading = false;
});

describe('Home', () => {
  it('leads with the three scent layers and one main action into Creative Studio', async () => {
    render(await Home());
    expect(screen.getByRole('heading', { level: 1, name: 'رایحه‌ات را بساز' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'شروع ساخت رایحه' })).toHaveAttribute('href', '/studio/creative');
    const layers = screen.getByRole('list', { name: 'سه لایهٔ یک رایحه' });
    expect(within(layers).getAllByRole('heading', { level: 2 }).map(item => item.textContent)).toEqual(['آغازین اولین برخورد', 'میانی دل رایحه', 'پایه ردّی که می‌ماند']);
    const ways = screen.getByRole('navigation', { name: 'راه‌های دیگر' });
    expect(within(ways).getByRole('link', { name: 'کشف عطرها' })).toHaveAttribute('href', '/shop');
    expect(within(ways).getByRole('link', { name: 'راهنمای شش‌گامی' })).toHaveAttribute('href', '/studio/guided');
  });

  it('offers the Guide from a mood, each opening the Guide with that mood', async () => {
    render(await Home());
    const section = screen.getByRole('heading', { level: 2, name: 'کمک می‌خواهی؟' }).closest('section') as HTMLElement;
    const moods = within(section).getByRole('navigation', { name: 'شروع راهنما با یک حال‌وهوا' });
    expect(within(moods).getByRole('link', { name: 'آرام و آسوده' })).toHaveAttribute('href', '/studio/guided?feeling=calm');
    expect(within(moods).getByRole('link', { name: 'شروع راهنما' })).toHaveAttribute('href', '/studio/guided');
    expect(within(section).queryByText(/به‌زودی/)).not.toBeInTheDocument();
  });
});

describe('Resume line under the main action', () => {
  it('is absent when there is no unfinished guide', () => {
    expect(resumeTarget({ activeId: null, askId: null, guides: [] })).toBeNull();
    const untouched: GuideStore = { activeId: 'u', askId: null, guides: [guide('u', 0, {})] };
    expect(resumeTarget(untouched)).toBeNull();
    const done: GuideStore = { activeId: 'd', askId: null, guides: [guide('d', 6, { feeling: 'calm' }, true)] };
    expect(resumeTarget(done)).toBeNull();
  });

  it('resumes the open guide where it stopped', () => {
    expect(resumeTarget({ activeId: calmAtWarmth.id, askId: null, guides: [calmAtWarmth] })).toEqual({ href: '/studio/guided', detail: 'مرحلهٔ ۳ از ۶، دمای حسی · آرام و آسوده' });
  });

  it('sends two guides that need a choice to the existing chooser', () => {
    const target = resumeTarget({ activeId: calmAtWarmth.id, askId: curiousAtFamilies.id, guides: [calmAtWarmth, curiousAtFamilies] });
    expect(target?.href).toBe('/studio/guided');
    expect(target?.detail).toMatch(/دو راهنمای نیمه‌کاره/);
  });

  it('opens a waiting guide by its id when the open one is finished', () => {
    const finished = guide('g-done', 6, { feeling: 'bright' }, true);
    expect(resumeTarget({ activeId: finished.id, askId: null, guides: [finished, curiousAtFamilies] })?.href).toBe('/studio/guided?guide=g-curious');
  });

  it('reads this tab’s guest guides and renders one link', async () => {
    sessionStorage.setItem('aroman-guided-v1:guest', JSON.stringify({ activeId: calmAtWarmth.id, askId: null, guides: [calmAtWarmth] }));
    render(<ResumeGuideLink />);
    const link = await screen.findByRole('link', { name: 'ادامهٔ راهنما' });
    expect(link).toHaveAttribute('href', '/studio/guided');
    expect(link).toHaveAccessibleDescription('مرحلهٔ ۳ از ۶، دمای حسی · آرام و آسوده');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('shows nothing while sign-in is still settling, then the account’s own guide', async () => {
    authMock.loading = true;
    sessionStorage.setItem('aroman-guided-v1:user:u1', JSON.stringify({ activeId: curiousAtFamilies.id, askId: null, guides: [curiousAtFamilies] }));
    const { rerender } = render(<ResumeGuideLink />);
    await new Promise(done => setTimeout(done, 10));
    expect(screen.queryByRole('link')).toBeNull();
    authMock.loading = false;
    authMock.user = { id: 'u1' };
    rerender(<ResumeGuideLink />);
    await waitFor(() => expect(screen.getByRole('link', { name: 'ادامهٔ راهنما' })).toHaveAccessibleDescription('مرحلهٔ ۲ از ۶، خانواده‌ها · کنجکاو و ماجراجو'));
  });
});
