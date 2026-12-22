'use client';
import { useState } from 'react';
import type { Family, Layer, Note } from '@/lib/api/client';
import { FacetedNoteCard } from '@/components/studio/FacetedNoteCard';
import { familyMood } from '@/lib/studio/presentation';
import { layerLabels } from '@/lib/studio/composition';

export function NoteLibrary({
  notes, families, selectedIds, count, query, familyId, loading, noteError, familyError, hasMore, active, targetLayer = 'top',
  onQuery, onFamily, onClearFilters, onSelect, onRetry, onRetryFamilies, onMore, onContinue, onBackToComposition = () => undefined,
}: {
  notes: Note[]; families: Family[]; selectedIds: Set<string>; count: number; query: string; familyId: string; targetLayer?: Layer;
  loading: boolean; noteError: string; familyError: string; hasMore: boolean; active: boolean;
  onQuery: (value: string) => void; onFamily: (value: string) => void; onClearFilters: () => void; onSelect: (note: Note) => void;
  onRetry: () => void; onRetryFamilies: () => void; onMore: () => void; onContinue: () => void; onBackToComposition?: () => void;
}) {
  const atLimit = count >= 6;
  const hasNotes = notes.length > 0;
  const hasFilters = Boolean(query.trim() || familyId);
  const [showAllMobileNotes, setShowAllMobileNotes] = useState(false);

  return (
    <section className="studio-panel studio-library" data-active={active} data-note-status={loading ? 'loading' : noteError ? 'error' : 'ready'} data-note-count={notes.length} aria-label="کتابخانه نت‌ها" role="tabpanel" id="studio-panel-0" aria-labelledby="studio-tab-0">
      <header className="studio-panel-heading">
        <div><h2 id="studio-panel-0-heading" tabIndex={-1}>کتابخانه نت‌ها</h2><p>{count ? 'نتی تازه به ترکیب اضافه کنید یا چیدمان نت‌های فعلی را ببینید.' : 'با یک نت شروع کنید. از نام یا خانوادهٔ رایحه برای پیدا کردنش کمک بگیرید.'}</p></div>
        <span className="studio-count-badge" aria-label={`${count} از ۶ نت انتخاب شده`}><strong>{count}</strong><span>از ۶ نت</span></span>
      </header>

      <div className="studio-picker-context" role="group" aria-label="لایهٔ هدف برای افزودن نت">
        <p>افزودن نت به لایهٔ <strong>{layerLabels[targetLayer]}</strong></p>
        <button type="button" onClick={onBackToComposition}>بازگشت به لایه‌ها</button>
      </div>

      <div className="studio-filters">
        <label className="studio-search">
          <span className="sr-only">جستجوی نت</span><span aria-hidden="true">⌕</span>
          <input value={query} maxLength={100} onChange={event => { setShowAllMobileNotes(false); onQuery(event.target.value); }} placeholder="جستجو میان نت‌ها…" />
        </label>
        <label className="studio-family-filter">
          <span className="sr-only">خانواده رایحه</span>
          <select aria-label="خانواده رایحه" value={familyId} onChange={event => { setShowAllMobileNotes(false); onFamily(event.target.value); }}>
            <option value="">همه خانواده‌ها</option>{families.map(family => <option key={family.id} value={family.id}>{family.name}</option>)}
          </select>
          <span aria-hidden="true">⌄</span>
        </label>
      </div>

      {familyError && <div role="alert" className="studio-inline-error">{familyError}<button type="button" onClick={onRetryFamilies}>تلاش دوباره</button></div>}
      {atLimit && <p className="studio-limit-hint" role="status">شش نت انتخاب شده است؛ برای افزودن نت تازه، یکی را از ترکیب بردارید.</p>}
      {loading && !hasNotes && <p className="studio-state" role="status"><span className="studio-loader-mark" aria-hidden="true">✳</span> در حال دریافت نت‌های آرومان…</p>}
      {noteError && !hasNotes && <div role="alert" className="studio-error-card"><span aria-hidden="true">!</span><div><strong>کتابخانه نت‌ها در دسترس نیست</strong><p>{noteError}{count > 0 && ' نت‌های انتخاب‌شده در ترکیب باقی مانده‌اند.'}</p><button className="min-h-11" type="button" onClick={onRetry}>تلاش دوباره</button></div></div>}
      {!loading && !noteError && !hasNotes && (
        <div className="studio-empty">
          <p role="status"><strong>{hasFilters ? 'نتی با این فیلترها پیدا نشد' : 'کتابخانه فعلاً نتی برای انتخاب ندارد'}</strong></p>
          {hasFilters && <button className="btn btn-secondary" type="button" onClick={onClearFilters}>پاک کردن فیلترهای نت</button>}
        </div>
      )}
      {count > 0 && <button className="studio-library-continue" type="button" onClick={onContinue} aria-label={`رفتن به ترکیب، ${count} از ۶ نت انتخاب شده`}><span>ادامه با نت‌های انتخاب‌شده</span><strong>{count.toLocaleString('fa-IR')} از ۶</strong><span aria-hidden="true">←</span></button>}

      {hasNotes && <div id="studio-note-results" className="faceted-note-grid" data-mobile-collapsed={!showAllMobileNotes} aria-label="نت‌های موجود">
        {notes.map(note => <FacetedNoteCard key={note.id} note={note} family={families.find(item => item.id === note.family_id)} selected={selectedIds.has(note.id)} atLimit={atLimit} onSelect={() => onSelect(note)} />)}
      </div>}
      {notes.length > 10 && <button className="studio-mobile-more-button" type="button" aria-controls="studio-note-results" aria-expanded={showAllMobileNotes} onClick={() => setShowAllMobileNotes(value => !value)}>{showAllMobileNotes ? 'نمایش نت‌های کمتر' : `نمایش ${(notes.length - 10).toLocaleString('fa-IR')} نت دیگر`}</button>}
      {hasNotes && noteError && <p role="alert" className="studio-inline-error">دریافت نت‌های بیشتر انجام نشد. نت‌های فعلی همچنان در دسترس‌اند.</p>}
      {hasNotes && loading && <p role="status" className="studio-state">در حال دریافت نت‌های بیشتر…</p>}
      {hasMore && <button className="studio-more-button" type="button" disabled={loading} onClick={noteError ? onRetry : onMore}>{noteError ? 'تلاش دوباره برای دریافت نت‌های بیشتر' : 'دریافت نت‌های بیشتر از کاتالوگ'}</button>}
      <div className="studio-family-key" aria-hidden="true">{families.slice(0, 4).map(family => <span key={family.id} data-mood={familyMood(family.name)}>{family.name}</span>)}</div>
    </section>
  );
}
