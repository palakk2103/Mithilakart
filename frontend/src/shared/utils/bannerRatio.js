// The shapes a banner can be shown in (width:height). Admin picks one for a whole set of banners;
// a banner without one keeps the section's built-in layout.
export const BANNER_RATIOS = [
  { id: '3:4', label: '3:4 Portrait', size: '900 × 1200 px' },
  { id: '16:9', label: '16:9 Wide', size: '1280 × 720 px' },
  { id: '4:3', label: '4:3 Classic', size: '1200 × 900 px' },
  { id: '1:1', label: '1:1 Square', size: '1000 × 1000 px' },
  { id: '2:1', label: '2:1 Wide strip', size: '1600 × 800 px' },
  { id: '4:1', label: '4:1 Slim strip', size: '1800 × 450 px' },
];

const IDS = new Set(BANNER_RATIOS.map((r) => r.id));

export const validRatio = (r) => (IDS.has(r) ? r : null);

/** '16:9' -> '16 / 9' for the CSS aspect-ratio property. */
export const ratioCss = (r) => (validRatio(r) ? r.replace(':', ' / ') : undefined);

/** width / height, e.g. 1.78 for 16:9. */
export const ratioValue = (r) => {
  const ok = validRatio(r);
  if (!ok) return null;
  const [w, h] = ok.split(':').map(Number);
  return w / h;
};

export const isPortraitRatio = (r) => {
  const v = ratioValue(r);
  return v !== null && v < 1;
};

/** The ratio shared by a set of banners: the first one that has a valid ratio, else null (section default). */
export const groupRatio = (banners) => {
  for (const b of banners || []) {
    const r = validRatio(b?.aspectRatio);
    if (r) return r;
  }
  return null;
};
