import { createElement, useState } from 'react';
import { getHeadingIcon } from '../constants/headingIcons';
import { getImageUrl } from '../utils/imageUtils';

const SIZE_MAP = {
  xs: { img: 'w-3.5 h-3.5', icon: 12, emoji: 'text-[0.95em]' },
  sm: { img: 'w-[18px] h-[18px]', icon: 15, emoji: 'text-[1.05em]' },
  md: { img: 'w-5 h-5 md:w-6 md:h-6', icon: 18, emoji: 'text-[1.1em]' },
  lg: { img: 'w-6 h-6 md:w-7 md:h-7', icon: 20, emoji: 'text-[1.15em]' },
};

const HeadingMediaBadge = ({ media, size = 'md', iconClassName = '', imageClassName = '' }) => {
  const [failedSrc, setFailedSrc] = useState('');
  const src = media?.type === 'image' && media.imageUrl ? getImageUrl(media.imageUrl) : '';
  const imgFailed = Boolean(src) && failedSrc === src;

  if (!media || media.type === 'none') return null;
  const spec = SIZE_MAP[size] || SIZE_MAP.md;

  if (media.type === 'emoji' && media.emoji) {
    return (
      <span
        aria-hidden="true"
        data-testid="heading-media-emoji"
        className={`inline-flex items-center justify-center flex-shrink-0 leading-none select-none ${spec.emoji}`}
      >
        {media.emoji}
      </span>
    );
  }

  if (media.type === 'icon' && media.iconKey) {
    const Icon = getHeadingIcon(media.iconKey);
    if (!Icon) return null;
    return (
      <span
        aria-hidden="true"
        data-testid="heading-media-icon"
        className={`inline-flex items-center justify-center flex-shrink-0 leading-none ${iconClassName || 'text-[color:var(--ml-primary,#207C8A)]'}`}
      >
        {createElement(Icon, { size: spec.icon })}
      </span>
    );
  }

  if (media.type === 'image' && src && !imgFailed) {
    return (
      <img
        src={src}
        alt=""
        aria-hidden="true"
        data-testid="heading-media-image"
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
        className={`${spec.img} flex-shrink-0 object-contain rounded-[4px] ${imageClassName}`}
      />
    );
  }

  return null;
};

/**
 * Renders an admin-configured heading or sub-heading with optional emoji, curated icon,
 * or small photo/PNG positioned to the left or right of the text.
 *
 * `media === null | undefined` keeps built-in `fallbackLeft` / `fallbackRight` nodes.
 * `media.type === 'none'` explicitly hides any built-in fallback.
 */
const HeadingWithMedia = ({
  media,
  children,
  size = 'md',
  iconClassName = '',
  imageClassName = '',
  fallbackLeft = null,
  fallbackRight = null,
  className = 'inline-flex items-center gap-1.5',
}) => {
  const isUnset = media === null || media === undefined || (typeof media === 'object' && media.type === 'default');
  if (isUnset) {
    if (!fallbackLeft && !fallbackRight) return <>{children}</>;
    return (
      <span className={className}>
        {fallbackLeft}
        <span className="min-w-0">{children}</span>
        {fallbackRight}
      </span>
    );
  }

  if (media.type === 'none') {
    return <>{children}</>;
  }

  const badge = (
    <HeadingMediaBadge
      media={media}
      size={size}
      iconClassName={iconClassName}
      imageClassName={imageClassName}
    />
  );

  if (!badge) return <>{children}</>;
  const isRight = media.position === 'right';

  return (
    <span className={className}>
      {!isRight && badge}
      <span className="min-w-0">{children}</span>
      {isRight && badge}
    </span>
  );
};

export { HeadingMediaBadge };
export default HeadingWithMedia;
