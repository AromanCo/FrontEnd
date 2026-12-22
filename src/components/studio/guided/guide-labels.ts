import { feelingOptions } from '@/lib/studio/guided/presentation';
import { RESULT_STEP, type StoredGuide } from '@/lib/studio/guided/session-store';
import { guidedStepNames } from './GuidedProgress';

const digits = new Intl.NumberFormat('fa-IR');

/** Where a guide stopped, and its mood: «مرحلهٔ ۳ از ۶، دمای حسی · آرام و آسوده». */
export function describeGuide(guide: StoredGuide): string {
  const feeling = feelingOptions.find(option => option.value === guide.answers.feeling)?.label;
  const where = guide.step >= RESULT_STEP ? 'پیشنهاد آماده است' : `مرحلهٔ ${digits.format(guide.step + 1)} از ۶، ${guidedStepNames[guide.step]}`;
  return feeling ? `${where} · ${feeling}` : where;
}

export const guideTitle = (guide: StoredGuide) =>
  guide.origin === 'guest' ? 'راهنمای مهمان' : guide.origin === 'account' ? 'راهنمای حساب' : 'راهنمای هدایت‌شده';
