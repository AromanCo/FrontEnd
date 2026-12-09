import Image from 'next/image';
import Link from 'next/link';
import { heroLayers } from '@/lib/visual/scent-imagery';
import { ResumeGuideLink } from './ResumeGuideLink';

/** Home hero: the three layers of a fragrance as staggered photographs, with one clear way in. */
export function ScentLayersHero() {
  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="home-hero-copy">
        <h1 id="home-hero-title" className="home-hero-title">رایحه‌ات را بساز</h1>
        <p className="home-hero-lede">هر عطر سه لایه دارد. از هر لایه نتی بردار، کنار هم بچین و ببین چه حسی دارد.</p>
        <div className="home-hero-actions">
          <Link className="vs-button" href="/studio/creative">شروع ساخت رایحه</Link>
          <ResumeGuideLink />
        </div>
        <nav className="home-hero-ways" aria-label="راه‌های دیگر">
          <Link href="/shop">کشف عطرها</Link>
          <Link href="/studio/guided">راهنمای شش‌گامی</Link>
        </nav>
      </div>
      <ol className="home-layers" aria-label="سه لایهٔ یک رایحه">
        {heroLayers.map((layer, index) => (
          <li key={layer.layer} className="home-layer" data-layer={layer.layer}>
            <figure className="home-layer-photo">
              <Image src={layer.image.src} alt="" width={layer.image.width} height={layer.image.height} sizes="(max-width: 760px) 45vw, 40vw" preload={index === 0} />
            </figure>
            <div className="home-layer-text">
              <h2>{layer.name} <span>{layer.line}</span></h2>
              <ul aria-label={`نت‌های لایهٔ ${layer.name}`}>{layer.notes.map(note => <li key={note}>{note}</li>)}</ul>
            </div>
          </li>
        ))}
      </ol>
      <p className="home-hero-credit">تصویر مفهومی</p>
    </section>
  );
}
