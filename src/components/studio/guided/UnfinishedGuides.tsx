'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { adoptGuestGuides, askedGuide, unfinishedGuides, type StoredGuide } from '@/lib/studio/guided/session-store';
import { describeGuide, guideTitle } from './guide-labels';

/** Unfinished guides kept in this tab for the signed-in person. Each opens at the step where it stopped. */
export function UnfinishedGuides({ userId }: { userId: string }) {
  const [state, setState] = useState<{ guides: StoredGuide[]; asking: boolean } | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const store = adoptGuestGuides(userId);
      setState({ guides: unfinishedGuides(store), asking: askedGuide(store) !== null });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [userId]);
  if (!state?.guides.length) return null;
  return (
    <section aria-labelledby="account-guides-heading" className="account-guides mt-9 sm:mt-12">
      <h2 id="account-guides-heading" className="text-2xl font-semibold sm:text-3xl">راهنماهای نیمه‌کاره</h2>
      <p className="mt-2 leading-8 text-[#715b72]">
        {state.asking ? 'دو راهنمای نیمه‌کاره دارید؛ هر کدام را بخواهید از همان مرحله ادامه دهید.' : 'پاسخ‌ها در همین برگه نگه داشته می‌شوند.'}
      </p>
      <ul className="mt-4 grid gap-3">
        {state.guides.map(guide => (
          <li key={guide.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="font-semibold">{guideTitle(guide)}</p>
              <p className="mt-1 text-sm leading-7 text-[#806f7d]">{describeGuide(guide)}</p>
            </div>
            <Link className="btn btn-secondary" href={`/studio/guided?guide=${encodeURIComponent(guide.id)}`} aria-label={`ادامهٔ ${guideTitle(guide)}، ${describeGuide(guide)}`}>
              ادامه
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
