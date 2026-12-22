'use client';

import { useEffect } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { adoptGuestGuides } from '@/lib/studio/guided/session-store';

/** At sign-in, this tab's guest guides move into that account, whichever page the sign-in happened on. */
export function GuidedOwnerSync() {
  const { user, authEnabled } = useAuth();
  const userId = authEnabled ? user?.id ?? null : null;
  useEffect(() => {
    if (userId) adoptGuestGuides(userId);
  }, [userId]);
  return null;
}
