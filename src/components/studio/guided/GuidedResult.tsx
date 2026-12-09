import type { Family } from '@/lib/api/client';
import type { GuidedAnswersDraft, RecommendationResult } from '@/lib/studio/guided/types';
import { feelingOptions, guidedFamilyMood } from '@/lib/studio/guided/presentation';
import Image from 'next/image';
import { familyImage, heroLayers } from '@/lib/visual/scent-imagery';

const layerLabels = { top: 'آغازین', heart: 'میانی', base: 'پایه' } as const;
const formatCount = new Intl.NumberFormat('fa-IR');

export function GuidedResult({
  result,
  answers,
  conceptName,
  families,
  onReview,
  onRestart,
  onInvalidStep,
  onContinueCreative,
  transferBusy,
}: {
  result: RecommendationResult;
  answers: GuidedAnswersDraft;
  conceptName: string;
  families: readonly Family[];
  onReview: () => void;
  onRestart: () => void;
  onInvalidStep: (step: number) => void;
  onContinueCreative: () => void;
  transferBusy: boolean;
}) {
  if (result.status === 'invalid') {
    const field = result.issues[0]?.field ?? 'answers';
    const step = field === 'familyIds' ? 1 : field.includes('temperature') ? 2 : field === 'scene' ? 3 : field.includes('Note') || field.includes('Affinity') ? 4 : field === 'discovery' ? 5 : 0;
    return (
      <section className="guided-result guided-result-error" aria-labelledby="guided-result-heading">
        <span className="guided-result-mark" aria-hidden="true">!</span>
        <h1 id="guided-result-heading" tabIndex={-1}>پیش از پیشنهاد، انتخاب‌ها را بررسی کنیم</h1>
        <p role="alert">{result.issues[0]?.message ?? result.explanation[0]}</p>
        <div className="guided-result-actions"><button type="button" className="guided-button-primary" onClick={() => onInvalidStep(step)}>بازبینی انتخاب</button><button type="button" className="guided-button-secondary" onClick={onReview}>مرور پاسخ‌ها</button></div>
      </section>
    );
  }

  if (result.status === 'no-match') {
    return (
      <section className="guided-result guided-result-empty" aria-labelledby="guided-result-heading">
        <div className="guided-result-empty-art" aria-hidden="true"><span>✧</span><i /><i /></div>
        <h1 id="guided-result-heading" tabIndex={-1}>این بار، انتخاب‌ها را کمی تغییر دهیم</h1>
        <p className="guided-result-lede" role="status">{result.explanation.join(' ')}</p>
        {result.notices.map((notice, index) => <p className="guided-result-notice" key={`${notice}-${index}`}>{notice}</p>)}
        <div className="guided-result-actions"><button type="button" className="guided-button-primary" onClick={onReview}>بازبینی انتخاب‌ها</button><button type="button" className="guided-button-secondary" onClick={onRestart}>شروع دوباره</button></div>
      </section>
    );
  }

  const familyById = new Map(families.map(family => [family.id.toLowerCase(), family]));
  const primarySelection = result.selections[0];
  const primaryFamily = primarySelection?.note.family_id ? familyById.get(primarySelection.note.family_id.toLowerCase()) : undefined;
  const mood = guidedFamilyMood(primaryFamily?.slug);
  const groups = (['top', 'heart', 'base'] as const).map(layer => ({
    layer,
    selections: result.selections.filter(selection => selection.layer === layer).slice().sort((a, b) => a.position - b.position),
  }));
  const likedIds = new Set((Array.isArray(answers.likedNoteIds) ? answers.likedNoteIds as string[] : []).map(id => id.toLowerCase()));
  const selectedFeeling = feelingOptions.find(option => option.value === answers.feeling);
  const [mainReason, ...moreReasons] = result.explanation;
  // One band per family in the recommendation, top layer first. A single family is one large photo.
  const familyArt = groups.flatMap(group => group.selections.map(selection => ({
    layer: group.layer,
    image: familyImage(selection.note.family_id ? familyById.get(selection.note.family_id.toLowerCase())?.slug : undefined),
  }))).filter((item, index, all): item is { layer: typeof item.layer; image: NonNullable<typeof item.image> } =>
    Boolean(item.image) && all.findIndex(other => other.image === item.image) === index).slice(0, 3);
  const layerArt = familyArt.length ? familyArt : heroLayers.map(hero => ({ layer: hero.layer, image: hero.image }));

  return (
    <section className="guided-result" aria-labelledby="guided-result-heading">
      <div className="guided-result-intro">
        <div className="guided-result-copy">
          <h1 id="guided-result-heading" tabIndex={-1}>این تصویرِ رایحهٔ شماست</h1>
          <p className="guided-result-name">{conceptName}</p>
          <ul className="guided-result-tags" aria-label="خلاصهٔ پیشنهاد">
            <li>{formatCount.format(result.selections.length)} نت</li>
            {selectedFeeling && <li>حال‌وهوای انتخابی، {selectedFeeling.label}</li>}
          </ul>
          {mainReason && <p className="guided-result-mood">{mainReason}</p>}
          <p className="guided-result-disclaimer">این تصویر مفهومی برای کشف سلیقهٔ شماست و دستور ساخت عطر محسوب نمی‌شود.</p>
        </div>
        <figure className="guided-result-art" data-mood={mood}>
          <ol aria-hidden="true">
            {layerArt.map(item => <li key={item.layer} data-layer={item.layer}><Image src={item.image.src} alt="" width={item.image.width} height={item.image.height} sizes="(max-width: 760px) 70vw, 30vw" /></li>)}
          </ol>
          <figcaption>تصویر مفهومی</figcaption>
        </figure>
      </div>

      <section className="guided-result-actions-panel" aria-labelledby="guided-result-next">
        <div>
          <h2 id="guided-result-next">ترکیب را به سلیقهٔ خودتان بچینید</h2>
          <p id="guided-transfer-description">با همین نام و نت‌ها وارد استودیو شوید و چیدمان لایه‌ها را تغییر دهید. هر وقت آماده بودید، همان‌جا ذخیره کنید.</p>
        </div>
        <div className="guided-result-actions guided-result-actions-grid">
          <button
            type="button"
            className="guided-button-primary"
            onClick={onContinueCreative}
            disabled={transferBusy}
            aria-describedby="guided-transfer-description"
          >
            {transferBusy ? 'در حال انتقال…' : 'رفتن به استودیوی خلاق'}
          </button>
          <button type="button" className="guided-button-secondary" onClick={onReview}>مرور پاسخ‌ها</button>
          <button type="button" className="guided-button-quiet" onClick={onRestart}>شروع دوباره</button>
        </div>
        {transferBusy && <p role="status" className="guided-actions-pending">پیشنهاد در حال انتقال به استودیوی خلاق است.</p>}
      </section>

      <div className="guided-result-body">
        <section className="guided-result-composition" aria-labelledby="guided-result-notes">
          <div className="guided-result-section-title"><h2 id="guided-result-notes">نت‌ها در سه لایه</h2></div>
          <div className="guided-result-layers">
            {groups.map(group => <section className="guided-result-layer" data-layer={group.layer} key={group.layer} aria-label={`لایهٔ ${layerLabels[group.layer]}`}>
              <div className="guided-layer-heading"><h3>{layerLabels[group.layer]}</h3></div>
              {group.selections.length ? <ul>{group.selections.map(selection => {
                const family = selection.note.family_id ? familyById.get(selection.note.family_id.toLowerCase()) : undefined;
                return (
                  <li key={selection.note.id} data-note-id={selection.note.id}>
                    <span className="guided-result-note-dot" aria-hidden="true" />
                    <div>
                      <strong>{selection.note.name}</strong>
                      {family && <small>{family.name}</small>}
                      {likedIds.has(selection.note.id.toLowerCase()) && <small className="guided-note-liked">پسندیدهٔ شما</small>}
                    </div>
                  </li>
                );
              })}</ul> : <p className="guided-result-layer-empty">هنوز نتی در این لایه نیست.</p>}
            </section>)}
          </div>
        </section>

        <section className="guided-result-story" aria-labelledby="guided-result-reasons">
          <div className="guided-result-section-title"><h2 id="guided-result-reasons">بیشتر دربارهٔ این پیشنهاد</h2></div>
          <div className="guided-result-explanations">{moreReasons.map((clause, index) => <p key={`${clause}-${index}`}>{clause}</p>)}</div>
          {result.notices.map((notice, index) => <p className="guided-result-notice" key={`${notice}-${index}`}>{notice}</p>)}
        </section>
      </div>
    </section>
  );
}
