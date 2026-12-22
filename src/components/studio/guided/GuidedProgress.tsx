export const guidedStepNames = ['حال‌وهوا', 'خانواده‌ها', 'دمای حسی', 'تصویر', 'نت‌ها', 'بازبینی'] as const;

const formatStep = new Intl.NumberFormat('fa-IR');

/** Six segments: done steps can be reopened, the current one is marked, later ones wait. */
export function GuidedProgress({
  step,
  onReview,
}: {
  step: number;
  onReview: (step: number) => void;
}) {
  const stepNumber = formatStep.format(step + 1);
  const total = formatStep.format(guidedStepNames.length);
  const current = guidedStepNames[step];

  return (
    <div className="guided-progress-wrap">
      <p className="guided-progress-copy" aria-live="polite" aria-atomic="true">گام {stepNumber} از {total}، {current}</p>
      <div
        className="guided-progress-track"
        role="progressbar"
        aria-label="پیشرفت راهنما"
        aria-valuemin={1}
        aria-valuemax={guidedStepNames.length}
        aria-valuenow={step + 1}
        aria-valuetext={`گام ${stepNumber} از ${total}، ${current}`}
      />
      <ol className="guided-progress-steps" aria-label="گام‌های راهنما">
        {guidedStepNames.map((name, index) => {
          const state = index < step ? 'done' : index === step ? 'current' : 'next';
          return (
            <li key={name} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              {state === 'done'
                ? <button type="button" onClick={() => onReview(index)} aria-label={`بازبینی مرحلهٔ ${name}`}><span className="guided-progress-name">{name}</span></button>
                : <span className="guided-progress-segment"><span className="guided-progress-name">{name}</span></span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
