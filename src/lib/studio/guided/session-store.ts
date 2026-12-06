import type { GuidedAnswersDraft } from './types';

/**
 * Unfinished Guided Studio work, kept per person in this browser tab (sessionStorage).
 * A guest's guides follow them into the account they sign in to. Another account never sees them.
 */
export const GUIDE_STEP_COUNT = 6;
export const RESULT_STEP = GUIDE_STEP_COUNT;
const STORE_PREFIX = 'aroman-guided-v1:';
const MAX_GUIDES = 6;

export type GuideOrigin = 'account' | 'guest';
export type StoredGuide = Readonly<{
  id: string;
  answers: GuidedAnswersDraft;
  conceptName: string;
  /** 0-5 for the six steps, RESULT_STEP for the recommendation. */
  step: number;
  updatedAt: number;
  /** True once the suggestion has been taken to Creative Studio. */
  done: boolean;
  origin?: GuideOrigin;
}>;
export type GuideStore = Readonly<{
  activeId: string | null;
  /** Set when a guest guide met an unfinished account guide at sign-in. The person chooses before either opens. */
  askId: string | null;
  guides: readonly StoredGuide[];
}>;

export const emptyGuideStore = (): GuideStore => ({ activeId: null, askId: null, guides: [] });
export const ownerKey = (userId: string | null | undefined) => (userId ? `user:${userId}` : 'guest');
const storageKey = (owner: string) => STORE_PREFIX + owner;

function storage(): Storage | null {
  try { return typeof window === 'undefined' ? null : window.sessionStorage; }
  catch { return null; }
}

function cleanGuide(value: unknown): StoredGuide | null {
  if (!value || typeof value !== 'object') return null;
  const guide = value as Record<string, unknown>;
  if (typeof guide.id !== 'string' || !guide.id || guide.id.length > 64) return null;
  if (!guide.answers || typeof guide.answers !== 'object' || Array.isArray(guide.answers)) return null;
  const step = typeof guide.step === 'number' && Number.isInteger(guide.step) && guide.step >= 0 && guide.step <= RESULT_STEP ? guide.step : 0;
  return {
    id: guide.id,
    answers: guide.answers as GuidedAnswersDraft,
    conceptName: typeof guide.conceptName === 'string' ? guide.conceptName.slice(0, 200) : '',
    step,
    updatedAt: typeof guide.updatedAt === 'number' ? guide.updatedAt : 0,
    done: guide.done === true,
    ...(guide.origin === 'account' || guide.origin === 'guest' ? { origin: guide.origin } : {}),
  };
}

export function parseGuideStore(raw: string | null): GuideStore {
  if (!raw) return emptyGuideStore();
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    const guides = (Array.isArray(value.guides) ? value.guides : []).map(cleanGuide).filter((guide): guide is StoredGuide => guide !== null);
    const ids = new Set(guides.map(guide => guide.id));
    const unique = guides.filter((guide, index) => guides.findIndex(other => other.id === guide.id) === index);
    const activeId = typeof value.activeId === 'string' && ids.has(value.activeId) ? value.activeId : null;
    const askId = typeof value.askId === 'string' && ids.has(value.askId) && value.askId !== activeId ? value.askId : null;
    return { activeId, askId, guides: unique };
  } catch {
    return emptyGuideStore();
  }
}

export function readGuideStore(owner: string): GuideStore {
  try { return parseGuideStore(storage()?.getItem(storageKey(owner)) ?? null); }
  catch { return emptyGuideStore(); }
}

export function writeGuideStore(owner: string, store: GuideStore): void {
  const target = storage();
  if (!target) return;
  try {
    if (!store.guides.length) target.removeItem(storageKey(owner));
    else target.setItem(storageKey(owner), JSON.stringify(store));
  } catch { /* Full or blocked storage: the guide still works for this page view. */ }
}

/** A guide that was opened but not answered at all. It is neither listed nor carried into an account. */
export const isUntouched = (guide: StoredGuide) => guide.step === 0 && Object.keys(guide.answers).length === 0;
export const isUnfinished = (guide: StoredGuide | undefined | null): guide is StoredGuide => Boolean(guide && !guide.done);
export const activeGuide = (store: GuideStore) => store.guides.find(guide => guide.id === store.activeId) ?? null;
export const askedGuide = (store: GuideStore) => {
  const active = activeGuide(store);
  return isUnfinished(active) ? store.guides.find(guide => guide.id === store.askId && isUnfinished(guide)) ?? null : null;
};
export const unfinishedGuides = (store: GuideStore) => store.guides.filter(guide => isUnfinished(guide) && !isUntouched(guide)).slice().sort((a, b) => b.updatedAt - a.updatedAt);

/** Keep the newest guides, never dropping the active or asked one. */
function trim(store: GuideStore): GuideStore {
  if (store.guides.length <= MAX_GUIDES) return store;
  const keep = new Set([store.activeId, store.askId].filter(Boolean));
  const rest = store.guides.filter(guide => !keep.has(guide.id)).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_GUIDES - keep.size);
  const ids = new Set([...keep, ...rest.map(guide => guide.id)]);
  return { ...store, guides: store.guides.filter(guide => ids.has(guide.id)) };
}

export function saveGuide(store: GuideStore, guide: StoredGuide): GuideStore {
  const exists = store.guides.some(item => item.id === guide.id);
  return trim({ ...store, guides: exists ? store.guides.map(item => item.id === guide.id ? guide : item) : [...store.guides, guide] });
}

/** Open one guide. The previous one stays in the list; any pending question is answered. */
export function chooseGuide(store: GuideStore, id: string, now = Date.now()): GuideStore {
  if (!store.guides.some(guide => guide.id === id)) return store;
  return { activeId: id, askId: null, guides: store.guides.map(guide => guide.id === id ? { ...guide, updatedAt: now } : guide) };
}

/** A fresh guide takes the place of the open one. Other waiting guides are untouched. */
export function startGuide(store: GuideStore, guide: StoredGuide): GuideStore {
  return trim({ activeId: guide.id, askId: null, guides: [...store.guides.filter(item => item.id !== store.activeId), guide] });
}

export function removeGuide(store: GuideStore, id: string): GuideStore {
  const guides = store.guides.filter(guide => guide.id !== id);
  const activeId = store.activeId === id ? (store.askId && store.askId !== id ? store.askId : null) : store.activeId;
  return { activeId, askId: store.askId === id || activeId === store.askId ? null : store.askId, guides };
}

/**
 * A guest signs in. Their guides join the account's. When both sides have an unfinished open guide,
 * neither replaces the other: the account guide stays open and the guest guide waits for the person's choice.
 */
export function mergeGuestIntoAccount(account: GuideStore, guest: GuideStore): GuideStore {
  if (!guest.guides.some(guide => !isUntouched(guide))) return account;
  const known = new Set(account.guides.map(guide => guide.id));
  const incoming = guest.guides.filter(guide => !known.has(guide.id) && !isUntouched(guide)).map(guide => ({ ...guide, origin: 'guest' as const }));
  const accountActive = activeGuide(account);
  const guestActive = incoming.find(guide => guide.id === guest.activeId) ?? null;
  const guides = [
    ...account.guides.map(guide => guide.id === accountActive?.id && isUnfinished(guide) && isUnfinished(guestActive) ? { ...guide, origin: 'account' as const } : guide),
    ...incoming,
  ];
  if (isUnfinished(accountActive) && isUnfinished(guestActive)) {
    return trim({ activeId: accountActive.id, askId: guestActive.id, guides });
  }
  if (guestActive && (isUnfinished(guestActive) || !accountActive)) {
    return trim({ activeId: guestActive.id, askId: null, guides });
  }
  return trim({ ...account, guides });
}

/** Moves this tab's guest guides into the signed-in account, once. */
export function adoptGuestGuides(userId: string): GuideStore {
  const owner = ownerKey(userId);
  const guest = readGuideStore('guest');
  const account = readGuideStore(owner);
  if (!guest.guides.length) return account;
  const merged = mergeGuestIntoAccount(account, guest);
  writeGuideStore(owner, merged);
  writeGuideStore('guest', emptyGuideStore());
  return merged;
}

export function newGuideId(): string {
  try { return crypto.randomUUID(); }
  catch { return `guide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; }
}
