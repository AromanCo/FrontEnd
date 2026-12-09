import Image from 'next/image';
import Link from 'next/link';
import { catalog, type Family, type Product } from '@/lib/api/client';
import { ProductCard } from '@/components/catalog/ProductCard';
import { ScentLayersHero } from '@/components/home/ScentLayersHero';
import { feelingOptions } from '@/lib/studio/guided/presentation';
import { familyImage } from '@/lib/visual/scent-imagery';

function FamilyTile({ family }: { family: Family }) {
  const photo = familyImage(family.slug);
  return (
    <li>
      <Link className="home-family" href={`/shop?family_id=${family.id}`}>
        {photo && <span className="home-family-photo"><Image src={photo.src} alt="" width={photo.width} height={photo.height} sizes="(max-width: 760px) 50vw, 22vw" /></span>}
        <strong>{family.name}</strong>
        {family.description && <span>{family.description}</span>}
      </Link>
    </li>
  );
}

export default async function Home() {
  let products: Product[] = [];
  let families: Family[] = [];
  let unavailable = false;
  try {
    [products, families] = await Promise.all([catalog.products({ limit: 3 }, true), catalog.families('', 6, 0, true)]);
  } catch {
    unavailable = true;
  }

  return <div className="vs-page home-page">
    <ScentLayersHero />

    <section className="home-band home-families" aria-labelledby="home-families-title">
      <div className="vs-container">
        <header className="home-band-heading">
          <h2 id="home-families-title">خانواده‌های رایحه</h2>
          <p>اگر هنوز نتی در ذهن نداری، از فضایی شروع کن که دوستش داری. عکس‌ها تصویر مفهومی هر خانواده‌اند.</p>
        </header>
        {unavailable
          ? <p className="home-state" role="status">خانواده‌ها الان در دسترس نیستند. کمی بعد دوباره سر بزن.</p>
          : families.length ? <ul className="home-family-grid">{families.map(family => <FamilyTile key={family.id} family={family} />)}</ul>
          : <p className="home-state">هنوز خانواده‌ای در کاتالوگ ثبت نشده است.</p>}
      </div>
    </section>

    <section className="home-band home-catalog" aria-labelledby="home-catalog-title">
      <div className="vs-container">
        <header className="home-band-heading home-band-heading-split">
          <h2 id="home-catalog-title">عطرها</h2>
          <Link className="vs-text-link" href="/shop">همهٔ عطرها</Link>
        </header>
        {unavailable
          ? <p className="home-state" role="status">کاتالوگ الان در دسترس نیست. کمی بعد دوباره سر بزن.</p>
          : products.length ? <div className="home-product-grid">{products.map(product => <ProductCard key={product.id} product={product} />)}</div>
          : <p className="home-state">هنوز عطری در کاتالوگ ثبت نشده است.</p>}
        <p className="home-note">تصویرها مفهومی‌اند و محصول واقعی را نشان نمی‌دهند.</p>
      </div>
    </section>

    <section className="home-band home-guide" aria-labelledby="home-guide-title">
      <div className="vs-container home-guide-inner">
        <div>
          <h2 id="home-guide-title">کمک می‌خواهی؟</h2>
          <p>راهنما با شش پرسش کوتاه یک طرح پیشنهادی برایت می‌چیند. بعد می‌توانی آن را در استودیو تغییر بدهی و ذخیره کنی.</p>
        </div>
        <nav aria-label="شروع راهنما با یک حال‌وهوا">
          <p className="home-guide-ask">رایحه‌ات بیشتر چه حسی داشته باشد؟</p>
          <ul className="home-moods">
            {feelingOptions.map(({ value, label }) => <li key={value}><Link href={`/studio/guided?feeling=${value}`}>{label}</Link></li>)}
          </ul>
          <Link className="vs-button vs-button-quiet" href="/studio/guided">شروع راهنما</Link>
        </nav>
      </div>
    </section>
  </div>;
}
