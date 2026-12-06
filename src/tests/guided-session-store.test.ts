import { beforeEach, describe, expect, it } from 'vitest';
import {
  activeGuide, adoptGuestGuides, askedGuide, chooseGuide, emptyGuideStore, mergeGuestIntoAccount, ownerKey, parseGuideStore,
  readGuideStore, removeGuide, RESULT_STEP, saveGuide, startGuide, unfinishedGuides, writeGuideStore, type StoredGuide,
} from '@/lib/studio/guided/session-store';

const guide = (id: string, step: number, extra: Partial<StoredGuide> = {}): StoredGuide => ({
  id, answers: { feeling: 'calm' }, conceptName: 'رایحهٔ من', step, updatedAt: step, done: false, ...extra,
});
const open = (g: StoredGuide) => ({ activeId: g.id, askId: null, guides: [g] });

describe('guided session store', () => {
  beforeEach(() => sessionStorage.clear());

  it('scopes storage to the guest or one account', () => {
    writeGuideStore(ownerKey('a'), open(guide('ga', 2)));
    writeGuideStore(ownerKey(null), open(guide('gg', 1)));
    expect(activeGuide(readGuideStore('user:a'))?.id).toBe('ga');
    expect(activeGuide(readGuideStore('guest'))?.id).toBe('gg');
    expect(readGuideStore('user:b').guides).toEqual([]);
  });

  it('ignores damaged storage and invalid steps', () => {
    expect(parseGuideStore('{not json')).toEqual(emptyGuideStore());
    const parsed = parseGuideStore(JSON.stringify({ activeId: 'x', askId: 'x', guides: [{ id: 'x', answers: {}, step: 99 }, { id: '', answers: {} }, { id: 'y', answers: [] }] }));
    expect(parsed.guides.map(g => [g.id, g.step])).toEqual([['x', 0]]);
    expect(parsed.askId).toBeNull();
  });

  it('keeps both unfinished guides at sign-in and asks which to continue', () => {
    const merged = mergeGuestIntoAccount(open(guide('account', 2)), open(guide('guest', 1)));
    expect(merged.guides.map(g => [g.id, g.step, g.origin])).toEqual([['account', 2, 'account'], ['guest', 1, 'guest']]);
    expect(activeGuide(merged)?.id).toBe('account');
    expect(askedGuide(merged)?.id).toBe('guest');
  });

  it('continues the guest guide when the account has none open or only a finished one', () => {
    expect(activeGuide(mergeGuestIntoAccount(emptyGuideStore(), open(guide('guest', 1))))?.id).toBe('guest');
    const finished = mergeGuestIntoAccount(open(guide('account', RESULT_STEP, { done: true })), open(guide('guest', 1)));
    expect([activeGuide(finished)?.id, finished.askId]).toEqual(['guest', null]);
  });

  it('keeps the account guide open when the guest one was already used', () => {
    const merged = mergeGuestIntoAccount(open(guide('account', 2)), open(guide('guest', RESULT_STEP, { done: true })));
    expect([activeGuide(merged)?.id, merged.askId, merged.guides.length]).toEqual(['account', null, 2]);
  });

  it('opens the chosen guide and leaves the other waiting', () => {
    const merged = mergeGuestIntoAccount(open(guide('account', 2)), open(guide('guest', 1)));
    const chosen = chooseGuide(merged, 'guest', 50);
    expect([chosen.activeId, chosen.askId]).toEqual(['guest', null]);
    expect(unfinishedGuides(chosen).map(g => g.id)).toEqual(['guest', 'account']);
    expect(chosen.guides.find(g => g.id === 'account')?.step).toBe(2);
  });

  it('moves this tab’s guest guides into the account once', () => {
    writeGuideStore('user:a', open(guide('account', 2)));
    writeGuideStore('guest', open(guide('guest', 1)));
    expect(askedGuide(adoptGuestGuides('a'))?.id).toBe('guest');
    expect(readGuideStore('guest').guides).toEqual([]);
    expect(askedGuide(adoptGuestGuides('a'))?.id).toBe('guest');
    expect(readGuideStore('user:a').guides).toHaveLength(2);
  });

  it('does not carry or list a guide that was opened but never answered', () => {
    const untouched = { id: 'empty', answers: {}, conceptName: '', step: 0, updatedAt: 1, done: false };
    const merged = mergeGuestIntoAccount(open(guide('account', 2)), open(untouched));
    expect([merged.guides.map(g => g.id), merged.askId]).toEqual([['account'], null]);
    expect(unfinishedGuides(open(untouched))).toEqual([]);
  });

  it('replaces only the open guide when starting fresh, and can remove one', () => {
    const merged = chooseGuide(mergeGuestIntoAccount(open(guide('account', 2)), open(guide('guest', 1))), 'account');
    const fresh = startGuide(merged, guide('new', 0));
    expect(fresh.guides.map(g => g.id)).toEqual(['guest', 'new']);
    expect(removeGuide(fresh, 'new').activeId).toBeNull();
    expect(saveGuide(fresh, guide('new', 3)).guides.find(g => g.id === 'new')?.step).toBe(3);
  });
});
