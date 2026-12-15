import { useEffect, useState } from 'react';
import { getCategoryListingBanners } from '../../../services/storefrontApi';
import { groupRatio, isPortraitRatio } from '../../../../../shared/utils/bannerRatio';
import BannerStrip from './BannerStrip';
import PeekBannerCarousel from './PeekBannerCarousel';

/**
 * Banners of a category listing page. Default shape 16:9; the admin can pick another ratio for the set
 * (portrait 3:4 uses the Amazon-style card row, the rest a strip in that shape).
 * Shows the selected category's own banners; only when `fallbackCategoryId` is given and the category has none does it show
 * that one's instead. With none at all, renders nothing.
 */
const ListingBannerSlider = ({ categoryId, fallbackCategoryId = null, onOpen, className = '', accent = null }) => {
  const [state, setState] = useState({ key: null, banners: [] });
  const key = categoryId ? `${categoryId}|${fallbackCategoryId || ''}` : null;

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    (async () => {
      let list = await getCategoryListingBanners(categoryId).catch(() => []);
      // A child without banners of its own (Jeans) shows its parent's (Men's Wear).
      if ((!Array.isArray(list) || !list.length) && fallbackCategoryId) list = await getCategoryListingBanners(fallbackCategoryId).catch(() => []);
      if (!cancelled) setState({ key, banners: Array.isArray(list) ? list : [] });
    })();
    return () => { cancelled = true; };
  }, [key, categoryId, fallbackCategoryId]);

  const banners = state.key === key ? state.banners : [];
  if (!banners.length) return null;
  const ratio = groupRatio(banners);

  if (isPortraitRatio(ratio)) {
    return (
      <div className={className}>
        <PeekBannerCarousel banners={banners} onOpen={onOpen} accent={accent || undefined} />
      </div>
    );
  }
  return <BannerStrip banners={banners} onOpen={onOpen} className={className} accent={accent} ratio={ratio || '16:9'} />;
};

export default ListingBannerSlider;
