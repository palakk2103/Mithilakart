import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useTabTheme from '../../../../../shared/hooks/useTabTheme';
import { getPageBanners } from '../../../services/storefrontApi';
import { groupRatio, isPortraitRatio } from '../../../../../shared/utils/bannerRatio';
import BannerStrip from './BannerStrip';
import PeekBannerCarousel from './PeekBannerCarousel';

// Theme flow names and marketplace tab names, both to the banner's commerce flow.
const COMMERCE_FLOW = { mithilakart: 'standard', quickshop: 'quick_shop', quick_shop: 'quick_shop', freshgrocery: 'fresh_grocery', groceries_fresh: 'fresh_grocery', mithilak: 'mithilak' };

/**
 * The banner slider the admin put on this page (Banner Manager > Landing Pages) for the current tab. No banners = nothing.
 * `page` is a key of shared/utils/bannerPages.js; `flow` overrides the current tab (a page with its own tab chips);
 * `fallback` is what the page showed before, kept while the admin has no banners for it.
 */
const PageBanners = ({ page, flow, className = 'px-3 pt-3', fallback = null }) => {
  const navigate = useNavigate();
  const { activeFlow } = useTabTheme();
  const commerceFlow = COMMERCE_FLOW[flow || activeFlow] || 'standard';
  const key = `${commerceFlow}:${page}`;
  const [state, setState] = useState({ key: null, banners: [] });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await getPageBanners(commerceFlow, page).catch(() => []);
      if (!cancelled) setState({ key: `${commerceFlow}:${page}`, banners: Array.isArray(list) ? list : [] });
    })();
    return () => { cancelled = true; };
  }, [commerceFlow, page]);

  const banners = state.key === key ? state.banners : [];
  if (!banners.length) return state.key === key ? fallback : null;
  const ratio = groupRatio(banners);
  const open = (link) => { if (/^https?:\/\//i.test(link)) window.location.assign(link); else navigate(link); };

  return (
    <div className={`w-full min-w-0 relative ${className}`} data-testid="page-banners" data-page={page}>
      {ratio && isPortraitRatio(ratio)
        ? <PeekBannerCarousel banners={banners} onOpen={open} />
        : <BannerStrip banners={banners} onOpen={open} ratio={ratio || '16:9'} />}
    </div>
  );
};

export default PageBanners;
