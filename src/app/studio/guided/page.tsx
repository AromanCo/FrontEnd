import type { Metadata } from 'next';
import { Suspense } from 'react';
import { GuidedStudio } from '@/components/studio/guided/GuidedStudio';

export const metadata: Metadata = {
  title: 'استودیوی هدایت‌شده | آرومان',
  description: 'با چند انتخاب حسی، یک تصویر مفهومی از رایحهٔ دلخواهتان بسازید.',
};

/** The guide reads `?feeling=`, `?guide=` and `?step=` on the client, so one instance survives step changes. */
export default function GuidedPage() {
  return <Suspense fallback={null}><GuidedStudio /></Suspense>;
}
