import { useMemo } from 'react';
import { usePublicConfig } from '../../shared/config/publicConfig';

/**
 * Look of the pandit card as the admin set it (server setting `purohitCard`, delivered in the
 * public storefront config). These defaults mirror backend/src/constants/purohitCard.js and the
 * card as it first shipped, so an unsaved or older config still renders correctly.
 */
export const DEFAULT_CARD_STYLE = {
  texts: {
    verified: 'Verified Purohit',
    available: 'Available for Puja Services',
    unavailable: 'Currently not available',
    qualifications: 'Qualifications',
    footer: 'Book Your Puja with Trusted Mithila Purohit',
    priceLabel: 'Dakshina',
  },
  templateImage: '',
  verified: { show: true, tick: true, bg: '#D5EEB4', border: '#8BC34A', text: '#1B5E20', tickBg: '#2E7D32' },
  badge: { line1Color: '#FFFFFF', line2Color: '#FFE14D', size: 'normal' },
  name: { color: '#FFFFFF', size: 'normal' },
  designation: { color: '#4A0D0D' },
};

export const SIZE_OPTIONS = [
  { value: 'small', label: 'Small' },
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
];
export const SIZE_SCALE = { small: 0.85, normal: 1, large: 1.15 };

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** Saved style laid over the defaults (every field present). */
export function mergeCardStyle(saved) {
  const s = obj(saved);
  const D = DEFAULT_CARD_STYLE;
  const texts = { ...D.texts };
  Object.keys(texts).forEach((k) => { const v = obj(s.texts)[k]; if (typeof v === 'string' && v.trim()) texts[k] = v; });
  return {
    texts,
    templateImage: typeof s.templateImage === 'string' ? s.templateImage : '',
    verified: { ...D.verified, ...obj(s.verified) },
    badge: { ...D.badge, ...obj(s.badge) },
    name: { ...D.name, ...obj(s.name) },
    designation: { ...D.designation, ...obj(s.designation) },
  };
}

/** The style to draw with: an explicit one (admin live preview) or the saved public one. */
export function useCardStyle(override) {
  const cfg = usePublicConfig();
  const saved = cfg.purohitCard;
  return useMemo(() => mergeCardStyle(override || saved), [override, saved]);
}

/** Section settings with the card texts / template the admin set on the server layered on top. */
export function withCardStyle(settings, cs) {
  return {
    ...(settings || {}),
    posterVerifiedText: cs.texts.verified,
    posterAvailableText: cs.texts.available,
    posterUnavailableText: cs.texts.unavailable,
    posterQualificationsTitle: cs.texts.qualifications,
    posterFooterText: cs.texts.footer,
    posterPriceLabel: cs.texts.priceLabel,
    posterTemplateImage: cs.templateImage || settings?.posterTemplateImage || '',
  };
}
