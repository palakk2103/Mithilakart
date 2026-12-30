import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFlashScreens } from '../../../../shared/config/publicConfig';
import { useFlashIntroStore } from '../../../../shared/config/flashIntroStore';
import { getImageUrl } from '../../../../shared/utils/imageUtils';
import { flashMaxHeight, flashRatio } from '../../../../shared/utils/flashShape';

// Each section's home page, and the colour its heading is written in.
const SECTIONS = {
  '/home': { tab: 'mithilakart', colour: 'var(--mk-dark,#3E5A44)' },
  '/': { tab: 'mithilakart', colour: 'var(--mk-dark,#3E5A44)' },
  '/mithilak': { tab: 'mithilak', colour: 'var(--ml-dark,#144F58)' },
  '/quick-shop': { tab: 'quick_shop', colour: 'var(--qs-dark,#d45014)' },
  '/fresh-grocery': { tab: 'groceries_fresh', colour: 'var(--fg-dark,#a96f0b)' },
};

/**
 * The section's flash banner (Admin > Banner Manager > Flash Screens), between the header and the main
 * categories of that section's home page. Scrolls away with the page; the categories then stick as before.
 */
const FlashBanner = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const screens = useFlashScreens();
  const covering = useFlashIntroStore((s) => s.covering);
  const [brokenUrl, setBrokenUrl] = useState('');

  const section = SECTIONS[pathname.replace(/^\/vendor(?=\/|$)/, '').replace(/(.)\/$/, '$1') || '/'];
  const banner = section && screens?.tabs?.[section.tab];
  if (!banner?.enabled) return null;
  const imageUrl = banner.imageUrl !== brokenUrl ? banner.imageUrl : '';
  if (!imageUrl && !banner.heading) return null;

  const ratio = flashRatio(banner);
  const open = () => {
    if (/^https?:\/\//i.test(banner.linkUrl)) window.location.assign(banner.linkUrl);
    else navigate(banner.linkUrl);
  };
  const Frame = banner.linkUrl ? 'button' : 'div';

  return (
    <div data-testid="flash-banner" data-tab={section.tab} className="w-full max-w-[900px] mx-auto px-3 md:px-0 pt-1 pb-1.5 md:pt-3">
      {banner.heading && (
        <p data-testid="flash-banner-heading" className="text-center text-[14px] md:text-[17px] font-black tracking-wide mb-1.5 break-words" style={{ color: section.colour }}>
          {banner.heading}
        </p>
      )}
      {imageUrl && (
        <Frame
          {...(banner.linkUrl ? { type: 'button', onClick: open } : {})}
          className="block mx-auto overflow-hidden rounded-2xl"
          // Full width, unless that would make it taller than its limit.
          style={ratio ? { width: `min(100%, calc(${flashMaxHeight(ratio)} * ${ratio}))`, aspectRatio: String(ratio) } : { width: 'fit-content', maxWidth: '100%' }}
        >
          <img
            src={getImageUrl(imageUrl)}
            alt={banner.heading || 'Mithilakart'}
            data-flash-image={section.tab}
            onError={() => setBrokenUrl(banner.imageUrl)}
            className={ratio ? 'block w-full h-full object-cover rounded-2xl' : 'block max-w-full h-auto rounded-2xl'}
            style={{ maxHeight: ratio ? undefined : '240px', visibility: covering && section.tab === 'mithilakart' ? 'hidden' : 'visible' }}
          />
        </Frame>
      )}
    </div>
  );
};

export default FlashBanner;
