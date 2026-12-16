export const HEADING_MEDIA_EMPTY = {
  type: 'none',
  emoji: '',
  iconKey: '',
  imageUrl: '',
  position: 'left',
};

const isSafeUrl = (value) => {
  const s = String(value || '').trim();
  if (!s) return false;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  return /^https?:\/\//i.test(s);
};

/**
 * Normalises a heading media object before saving to the API or comparing dirty state.
 * Returns `null` when set to "default" (unset), `{ type: 'none', position }` when
 * explicitly cleared, or a clean emoji / icon / image payload.
 */
export const sanitizeHeadingMedia = (media, { allowDefault = false } = {}) => {
  if (media === null || media === undefined) return allowDefault ? null : null;
  if (typeof media !== 'object') return null;

  const position = media.position === 'right' ? 'right' : 'left';
  const type = String(media.type || '').trim().toLowerCase();

  if (type === 'default') return null;
  if (type === 'none') {
    return { type: 'none', emoji: '', iconKey: null, imageUrl: '', position };
  }
  if (type === 'emoji') {
    const emoji = String(media.emoji || '').trim().slice(0, 16);
    return emoji
      ? { type: 'emoji', emoji, iconKey: null, imageUrl: '', position }
      : { type: 'none', emoji: '', iconKey: null, imageUrl: '', position };
  }
  if (type === 'icon') {
    const iconKey = String(media.iconKey || '').trim();
    return iconKey
      ? { type: 'icon', emoji: '', iconKey, imageUrl: '', position }
      : { type: 'none', emoji: '', iconKey: null, imageUrl: '', position };
  }
  if (type === 'image') {
    const imageUrl = String(media.imageUrl || '').trim();
    return isSafeUrl(imageUrl)
      ? { type: 'image', emoji: '', iconKey: null, imageUrl, position }
      : { type: 'none', emoji: '', iconKey: null, imageUrl: '', position };
  }

  return null;
};

export const normalizeHeadingMediaForForm = (media, { defaultWhenNull = false } = {}) => {
  if (!media || typeof media !== 'object') {
    return { ...HEADING_MEDIA_EMPTY, type: defaultWhenNull ? 'default' : 'none' };
  }
  const type = ['none', 'emoji', 'icon', 'image'].includes(media.type) ? media.type : 'none';
  return {
    type,
    emoji: media.emoji || '',
    iconKey: media.iconKey || '',
    imageUrl: media.imageUrl || '',
    position: media.position === 'right' ? 'right' : 'left',
  };
};

export const headingMediaKey = (media) => {
  const clean = sanitizeHeadingMedia(media);
  return clean ? `${clean.type}:${clean.position}:${clean.emoji}:${clean.iconKey || ''}:${clean.imageUrl}` : 'default';
};

