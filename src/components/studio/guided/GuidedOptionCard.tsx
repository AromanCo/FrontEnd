import Image from 'next/image';
import type { ReactNode } from 'react';
import type { ScentImage } from '@/lib/visual/scent-imagery';

export function GuidedOptionCard({
  type,
  name,
  value,
  checked,
  title,
  description,
  tone = 'neutral',
  onChange,
  detail,
  image,
}: {
  type: 'radio' | 'checkbox';
  name: string;
  value: string;
  checked: boolean;
  title: string;
  description?: string;
  tone?: string;
  onChange: (checked: boolean) => void;
  detail?: ReactNode;
  /** A licensed mood photo. Without one the option is a large type row. */
  image?: ScentImage;
}) {
  return (
    <label className="guided-option-card" data-selected={checked} data-tone={tone} data-photo={image ? 'true' : undefined}>
      <input
        className="guided-option-input"
        type={type}
        name={name}
        value={value}
        checked={checked}
        onChange={event => onChange(event.currentTarget.checked)}
      />
      {image && <span className="guided-option-photo">
        <Image src={image.src} alt="" width={image.width} height={image.height} sizes="(max-width: 760px) 50vw, 20vw" />
        <small aria-hidden="true">تصویر مفهومی</small>
      </span>}
      <span className="guided-option-copy">
        <strong>{title}</strong>
        {description && <span>{description}</span>}
        {detail}
      </span>
      <span className="guided-option-mark" aria-hidden="true" />
      <span className="sr-only">{checked ? 'انتخاب شده' : 'انتخاب نشده'}</span>
    </label>
  );
}
