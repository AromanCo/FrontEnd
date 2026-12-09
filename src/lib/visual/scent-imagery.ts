/**
 * Licensed mood photographs shared by Home and the Guide.
 * Sources and usage rights: public/images/scent/IMAGE-SOURCES.md. Each photo is a mood, never a product.
 */
export type ScentImage = Readonly<{ src: string; width: number; height: number }>;

const image = (name: string, width: number, height: number): ScentImage => ({ src: `/images/scent/${name}.webp`, width, height });

export const scentImages = {
  lemon: image('lemon', 1200, 612),
  jasmine: image('jasmine', 1020, 707),
  sandal: image('sandal', 1000, 675),
  vanilla: image('vanilla', 1200, 960),
  amber: image('amber', 912, 855),
  fresh: image('fresh', 1200, 800),
  grapefruit: image('grapefruit', 684, 990),
  iris: image('iris', 1000, 786),
  incense: image('incense', 900, 801),
  sea: image('sea', 1000, 567),
  garden: image('garden', 1000, 700),
  pine: image('pine', 660, 800),
  cocoa: image('cocoa', 1100, 640),
} as const;

/** The three layers of a fragrance, drawn as artwork on Home. Notes are names only in this slice. */
export const heroLayers = [
  { layer: 'top', name: 'آغازین', line: 'اولین برخورد', notes: ['لیمو', 'گریپ‌فروت'], image: scentImages.lemon },
  { layer: 'heart', name: 'میانی', line: 'دل رایحه', notes: ['یاس', 'زنبق'], image: scentImages.jasmine },
  { layer: 'base', name: 'پایه', line: 'ردّی که می‌ماند', notes: ['چوب صندل', 'وانیل'], image: scentImages.sandal },
] as const;

const familyImages: Readonly<Record<string, ScentImage>> = {
  floral: scentImages.jasmine,
  citrus: scentImages.lemon,
  woody: scentImages.sandal,
  amber: scentImages.amber,
  fresh: scentImages.fresh,
  gourmand: scentImages.vanilla,
};

/** A family from the catalog without a known slug is shown as text only. */
export const familyImage = (slug: string | undefined): ScentImage | undefined => (slug ? familyImages[slug] : undefined);

export const temperatureImages: Readonly<Record<string, ScentImage>> = {
  bright: scentImages.sea,
  soft: scentImages.iris,
  warm: scentImages.incense,
};

export const sceneImages: Readonly<Record<string, ScentImage>> = {
  rainGarden: scentImages.fresh,
  citrusMorning: scentImages.grapefruit,
  quietFlowers: scentImages.garden,
  woodland: scentImages.pine,
  warmEvening: scentImages.incense,
  coffeePause: scentImages.cocoa,
};
