import { useEffect, useState } from 'react';
import { getTabTopBanners } from '../../../services/storefrontApi';
import PeekBannerCarousel from './PeekBannerCarousel';
import useOpenBannerLink from '../../../hooks/useOpenBannerLink';

/**
 * Portrait (3:4) banner slider at the very top of the Quick Shop / Fresh & Groceries home - the same slider the
 * Mithilakart and Mithilak category pages use. Managed in Admin -> Banners (placement "Top banner"). No banners = nothing.
 */
const TabTopBanners = ({ commerceFlow, accent = '#3E5A44' }) => {
  const openBanner = useOpenBannerLink();
  const [state, setState] = useState({ flow: null, banners: [] });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await getTabTopBanners(commerceFlow).catch(() => []);
      if (!cancelled) setState({ flow: commerceFlow, banners: Array.isArray(list) ? list : [] });
    })();
    return () => { cancelled = true; };
  }, [commerceFlow]);

  const banners = state.flow === commerceFlow ? state.banners : [];
  if (!banners.length) return null;

  return (
    <div className="px-3 pt-3" data-testid="tab-top-banners">
      <PeekBannerCarousel
        banners={banners}
        accent={accent}
        onOpen={openBanner}
      />
    </div>
  );
};

export default TabTopBanners;
