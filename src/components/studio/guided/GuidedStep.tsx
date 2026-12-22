import Link from 'next/link';
import type { Family } from '@/lib/api/client';
import type { Feeling, GuidedAnswersDraft, GuidedCatalogNote, NoteAffinityStatus, Scene, Temperature } from '@/lib/studio/guided/types';
import { feelingOptions, guidedFamilyMood } from '@/lib/studio/guided/presentation';
import { familyImage, sceneImages, temperatureImages } from '@/lib/visual/scent-imagery';
import { GuidedNotePicker } from './GuidedNotePicker';
import { GuidedOptionCard } from './GuidedOptionCard';

const temperatureOptions: { value: Temperature; label: string; description: string; tone: string }[] = [
  { value: 'bright', label: 'روشن و تازه', description: 'حسی سبک و بیدارکننده در تصور.', tone: 'sage' },
  { value: 'soft', label: 'نرم و متعادل', description: 'میانه‌ای آرام، بدون تأکید بر گرما یا تازگی.', tone: 'lilac' },
  { value: 'warm', label: 'گرم و دربرگیرنده', description: 'فضایی صمیمی و عمیق در تصور.', tone: 'champagne' },
];
const sceneOptions: { value: Scene; label: string; description: string; tone: string }[] = [
  { value: 'rainGarden', label: 'باغ پس از باران', description: 'هوای تازه، برگ‌های سبز و سکوت.', tone: 'sage' },
  { value: 'citrusMorning', label: 'صبحی روشن', description: 'نور نرم و میوه‌ای که تازه پوست گرفته شده.', tone: 'champagne' },
  { value: 'quietFlowers', label: 'گوشه‌ای پر از گل', description: 'لطافت گل‌ها در فضایی آرام.', tone: 'lilac' },
  { value: 'woodland', label: 'مسیر میان درختان', description: 'سایه، چوب و قدم‌زدن آرام.', tone: 'green' },
  { value: 'warmEvening', label: 'غروب گرم', description: 'نور کم و لحظه‌ای صمیمی.', tone: 'blush' },
  { value: 'coffeePause', label: 'مکث کنار فنجان', description: 'فضایی دلنشین و کمی شیرین.', tone: 'plum' },
];

export function GuidedStep({
  step,
  answers,
  families,
  notes,
  noteLoading,
  noteError,
  familyLoading,
  familyError,
  onFeeling,
  onFamily,
  onTemperature,
  onScene,
  onLike,
  onAvoid,
  onRemoveNote,
  onSkipNotes,
  onRetryNotes,
  onRetryFamilies,
  feedback,
}: {
  step: number;
  answers: GuidedAnswersDraft;
  families: readonly Family[];
  notes: readonly GuidedCatalogNote[];
  noteLoading: boolean;
  noteError: string;
  familyLoading: boolean;
  familyError: string;
  onFeeling: (value: Feeling) => void;
  onFamily: (id: string) => void;
  onTemperature: (value: Temperature) => void;
  onScene: (value: Scene) => void;
  onLike: (id: string) => void;
  onAvoid: (id: string) => void;
  onRemoveNote: (group: 'liked' | 'avoided', id: string) => void;
  onSkipNotes: () => void;
  onRetryNotes: () => void;
  onRetryFamilies: () => void;
  feedback: string;
}) {
  const titles = [
    ['حال‌وهوای شما', 'از یک حس شروع کنیم. بعداً هم می‌توانی عوضش کنی.', 'رایحه‌ات بیشتر چه حسی داشته باشد؟'],
    ['جهان‌های رایحه', 'یک یا دو خانواده را بردار. ترتیب انتخابت مهم است.', 'کدام خانواده‌ها را بیشتر دوست داری؟'],
    ['دمای حسی', 'دمای واقعی نیست؛ فقط تصویری که به سلیقه‌ات نزدیک‌تر است.', 'کدام به حال‌وهوای دلخواهت نزدیک‌تر است؟'],
    ['یک تصویر برای خیال', 'گاهی یک فضا سلیقه را بهتر از نام نت‌ها نشان می‌دهد.', 'کدام لحظه را انتخاب می‌کنی؟'],
    ['نت‌هایی که به دلتان می‌نشینند', 'نت‌های آشنا را بردار یا کنار بگذار. اگر نمی‌دانی، از این گام رد شو.', 'کدام نت‌ها را دوست داری و کدام را نه؟'],
  ] as const;
  if (step < 0 || step > 4) return null;
  const [title, subtitle, question] = titles[step]!;
  const selectedFamilies = Array.isArray(answers.familyIds) ? answers.familyIds as string[] : [];
  const previousFeeling = step > 0 ? feelingOptions.find(option => option.value === answers.feeling) : undefined;
  const previousFamilies = step > 1 ? families.filter(family => selectedFamilies.includes(family.id)) : [];
  const liked = Array.isArray(answers.likedNoteIds) ? answers.likedNoteIds as string[] : [];
  const avoided = Array.isArray(answers.avoidedNoteIds) ? answers.avoidedNoteIds as string[] : [];

  return (
    <section className={`guided-step guided-step-${step + 1}`} aria-labelledby="guided-step-heading">
      <div className="guided-step-lead">
        <div className="guided-step-heading">
          <h1 id="guided-step-heading" tabIndex={-1}>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {(previousFeeling || previousFamilies.length > 0) && (
          <ul className="guided-prior-choices" aria-label="انتخاب‌های قبلی شما">
            {previousFeeling && <li>{previousFeeling.label}</li>}
            {previousFamilies.map(family => <li key={family.id}>{family.name}</li>)}
          </ul>
        )}
      </div>
      <div className="guided-step-body">
      <h2 className="guided-question">{question}</h2>

      {step === 0 && <>
        <fieldset className="guided-choice-grid guided-choice-grid-feeling">
          <legend className="sr-only">حال‌وهوای رایحه</legend>
          {feelingOptions.map(option => <GuidedOptionCard key={option.value} type="radio" name="feeling" value={option.value} checked={answers.feeling === option.value} title={option.label} description={option.description} tone={option.tone} onChange={() => onFeeling(option.value)} />)}
        </fieldset>
        <p className="guided-help-copy">این انتخاب فقط جهت پیشنهاد را شکل می‌دهد. نتیجه یک برداشت مفهومی است، نه دستور ساخت.</p>
      </>}

      {step === 1 && <>
        {familyLoading && <div className="guided-inline-state" role="status"><span className="guided-spinner" aria-hidden="true" />در حال دریافت خانواده‌ها…</div>}
        {familyError && <div className="guided-inline-error" role="alert"><p>{familyError} پاسخ‌های قبلی‌ات سر جایشان هستند.</p><button type="button" className="guided-small-action" onClick={onRetryFamilies}>تلاش دوباره</button></div>}
        {!familyLoading && !familyError && families.length === 0 && <div className="guided-empty-catalog"><span aria-hidden="true">✧</span><strong role="status">خانواده‌ای در کاتالوگ در دسترس نیست.</strong><p>راهنما بدون خانواده‌های کاتالوگ پیشنهادی نمی‌سازد. می‌توانی در استودیو خودت نت‌ها را بچینی.</p><Link href="/studio/creative">رفتن به استودیوی خلاق</Link></div>}
        {!familyLoading && !familyError && families.length > 0 && <fieldset className="guided-choice-grid guided-choice-grid-families">
          <legend className="sr-only">یک یا دو خانواده انتخاب کنید</legend>
          {families.map(family => <GuidedOptionCard key={family.id} type="checkbox" name="familyIds" value={family.id} checked={selectedFamilies.includes(family.id)} title={family.name} description={family.description ?? undefined} tone={guidedFamilyMood(family.slug)} image={familyImage(family.slug)} detail={<small className="guided-option-order">{selectedFamilies.includes(family.id) ? `انتخاب ${new Intl.NumberFormat('fa-IR').format(selectedFamilies.indexOf(family.id) + 1)}` : 'خانواده'}</small>} onChange={() => onFamily(family.id)} />)}
        </fieldset>}
        <div className="guided-step-footnote" aria-live="polite"><span>{new Intl.NumberFormat('fa-IR').format(selectedFamilies.length)} از ۲ خانواده</span><span>خانواده‌ها دسته‌بندی‌های کلی کاتالوگ‌اند و همهٔ ویژگی‌های هر نت را نمی‌گویند.</span></div>
        {feedback && <p className="guided-feedback" role="status">{feedback}</p>}
      </>}

      {step === 2 && <>
        <fieldset className="guided-choice-grid guided-choice-grid-temperature">
          <legend className="sr-only">دمای حسی</legend>
          {temperatureOptions.map(option => <GuidedOptionCard key={option.value} type="radio" name="temperature" value={option.value} checked={answers.temperature === option.value} title={option.label} description={option.description} tone={option.tone} image={temperatureImages[option.value]} onChange={() => onTemperature(option.value)} />)}
        </fieldset>
        <p className="guided-help-copy">این واژه‌ها سلیقه را توصیف می‌کنند، نه ماندگاری یا قدرت عطر را.</p>
      </>}

      {step === 3 && <>
        <fieldset className="guided-choice-grid guided-choice-grid-scenes">
          <legend className="sr-only">تصویر ذهنی</legend>
          {sceneOptions.map(option => <GuidedOptionCard key={option.value} type="radio" name="scene" value={option.value} checked={answers.scene === option.value} title={option.label} description={option.description} tone={option.tone} image={sceneImages[option.value]} onChange={() => onScene(option.value)} />)}
        </fieldset>
        <p className="guided-help-copy">عکس‌ها تصویر خیالی‌اند و چیزی دربارهٔ نت‌ها یا عطر واقعی ادعا نمی‌کنند.</p>
      </>}

      {step === 4 && <GuidedNotePicker
        notes={notes} families={families} liked={liked} avoided={avoided}
        familyPreferenceIds={selectedFamilies}
        status={answers.noteAffinityStatus as NoteAffinityStatus | undefined}
        loading={noteLoading} error={noteError} empty={notes.length === 0}
        onLike={onLike} onAvoid={onAvoid} onSkip={onSkipNotes} onRetry={onRetryNotes} onRemove={onRemoveNote}
      />}
      </div>
    </section>
  );
}
