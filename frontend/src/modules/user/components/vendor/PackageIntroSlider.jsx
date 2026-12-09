import { useEffect, useState } from 'react';
import { getPackages } from '../../services/packageApi';
import PackageSlider from './PackageSlider';

/**
 * Landing-page introduction to the admin-managed customisable packages (e.g. Mithila Dwirangman).
 * The same slider also lives inside each package's own category page (PackagePromo).
 * Renders nothing when the tab has no active package.
 */
const PackageIntroSlider = ({ marketplaceTab = 'mithilak', className = '' }) => {
  const [packages, setPackages] = useState([]);

  useEffect(() => {
    let cancelled = false;
    getPackages(marketplaceTab)
      .then((data) => { if (!cancelled) setPackages(Array.isArray(data) ? data : (data?.data || [])); })
      .catch(() => { /* the slider is an extra: no packages → nothing shown */ });
    return () => { cancelled = true; };
  }, [marketplaceTab]);

  return <PackageSlider packages={packages} className={className} testId="package-intro" />;
};

export default PackageIntroSlider;
