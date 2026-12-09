'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { describeGuide } from '@/components/studio/guided/guide-labels';
import { activeGuide, adoptGuestGuides, askedGuide, isUnfinished, isUntouched, readGuideStore, unfinishedGuides, type GuideStore } from '@/lib/studio/guided/session-store';

type Resume = Readonly<{ href: string; detail: string }>;

/** Where «ادامهٔ راهنما» leads for this person in this tab, or null when nothing is unfinished. */
export function resumeTarget(store: GuideStore): Resume | null {
  const asked = askedGuide(store);
  // Two unfinished guides met at sign-in: the guide page opens the existing chooser.
  if (asked) return { href: '/studio/guided', detail: 'دو راهنمای نیمه‌کاره داری. انتخاب کن کدام را ادامه بدهی.' };
  const active = activeGuide(store);
  if (isUnfinished(active) && !isUntouched(active)) return { href: '/studio/guided', detail: describeGuide(active) };
  const waiting = unfinishedGuides(store)[0];
  return waiting ? { href: `/studio/guided?guide=${encodeURIComponent(waiting.id)}`, detail: describeGuide(waiting) } : null;
}

/** One quiet line under the main action. Its space is reserved, so the action never moves while this loads. */
export function ResumeGuideLink() {
  const { user, loading, authEnabled } = useAuth();
  const userId = user?.id ?? null;
  const owner = !authEnabled ? 'guest' : loading ? null : userId ? `user:${userId}` : 'guest';
  const [resume, setResume] = useState<Readonly<{ owner: string; target: Resume | null }> | null>(null);

  useEffect(() => {
    if (!owner) return;
    // This tab's guides live in sessionStorage, which the server cannot see.
    const timer = window.setTimeout(() => {
      const store = userId && authEnabled ? adoptGuestGuides(userId) : readGuideStore('guest');
      setResume({ owner, target: resumeTarget(store) });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [owner, userId, authEnabled]);

  const target = resume && resume.owner === owner ? resume.target : null;
  return (
    <div className="home-resume" aria-live="polite">
      {target && <>
        <Link className="home-resume-link" href={target.href} aria-describedby="home-resume-detail">ادامهٔ راهنما</Link>
        <span id="home-resume-detail" className="home-resume-detail">{target.detail}</span>
      </>}
    </div>
  );
}
