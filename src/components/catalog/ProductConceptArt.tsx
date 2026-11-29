const sceneFor = (slug: string) =>
  Array.from(slug).reduce((scene, letter) => (scene * 31 + letter.charCodeAt(0)) >>> 0, 0) % 6;

export function ProductConceptArt({ slug, className }: { slug: string; className?: string }) {
  return (
    <figure className={`product-concept-art ${className ?? ''}`} data-scene={sceneFor(slug)}>
      <div className="product-art-still-life" aria-hidden="true">
        <span className="product-art-halo" />
        <span className="product-art-orbit" />
        <span className="product-art-vessel" />
      </div>
      <figcaption className="product-art-label">تصویر مفهومی</figcaption>
    </figure>
  );
}
