import Link from 'next/link';
import type { Product } from '@/lib/api/client';
import { ProductConceptArt } from '@/components/catalog/ProductConceptArt';

export function ProductCard({ product, catalogSuffix = '' }: { product: Product; catalogSuffix?: string }) {
  return <article className="product-editorial-card">
    <ProductConceptArt slug={product.slug} />
    <div className="product-editorial-copy">
      {product.is_demo && <p className="eyebrow">محصول نمایشی</p>}
      <h3>{product.name}</h3>
      <p className="product-description">{product.description || 'شرح محصول هنوز ارائه نشده است.'}</p>
      <Link className="product-detail-link" href={`/shop/${product.id}${catalogSuffix}`}>مشاهده جزئیات <span aria-hidden="true">←</span></Link>
    </div>
  </article>;
}
