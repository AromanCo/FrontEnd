import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, expect, it, vi } from 'vitest';
import { UnfinishedGuides } from '@/components/studio/guided/UnfinishedGuides';
import { writeGuideStore, type StoredGuide } from '@/lib/studio/guided/session-store';

vi.mock('next/link', () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => <a href={href} {...props}>{children}</a> }));
const g = (id: string, step: number, feeling: string, extra: Partial<StoredGuide> = {}): StoredGuide => ({ id, answers: { feeling }, conceptName: '', step, updatedAt: step, done: false, ...extra });

beforeEach(() => sessionStorage.clear());

it('lists both guides after sign-in, each opening at its own step', async () => {
  writeGuideStore('user:a', { activeId: 'acc', askId: null, guides: [g('acc', 2, 'calm')] });
  writeGuideStore('guest', { activeId: 'gst', askId: null, guides: [g('gst', 1, 'curious')] });
  render(<UnfinishedGuides userId="a" />);
  expect(await screen.findByRole('heading', { name: 'راهنماهای نیمه‌کاره' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /ادامهٔ راهنمای حساب، مرحلهٔ ۳ از ۶/ })).toHaveAttribute('href', '/studio/guided?guide=acc');
  expect(screen.getByRole('link', { name: /ادامهٔ راهنمای مهمان، مرحلهٔ ۲ از ۶/ })).toHaveAttribute('href', '/studio/guided?guide=gst');
});

it('shows nothing for a guide already taken to Creative Studio, or for another account', async () => {
  writeGuideStore('user:a', { activeId: 'acc', askId: null, guides: [g('acc', 6, 'calm', { done: true })] });
  writeGuideStore('user:b', { activeId: 'b', askId: null, guides: [g('b', 2, 'calm')] });
  const { container } = render(<UnfinishedGuides userId="a" />);
  await new Promise(resolve => setTimeout(resolve, 10));
  expect(container).toBeEmptyDOMElement();
});
