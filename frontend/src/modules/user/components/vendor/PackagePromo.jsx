import { useEffect, useState } from 'react';
import { getPackages } from '../../services/packageApi';
import PackageSlider from './PackageSlider';

/**
 * Swipeable entry cards for admin-managed customisable packages (e.g. Mithila Dwirangman).
 * Renders nothing when the tab has no active package. Inside a category (`categoryId`)
 * only the packages linked to it — or to a child category under it — show; the admin
 * picks that category on the package. `showAll` (the "All" view) lists every package of the
 * tab, as long as at least one is linked to this category. `onCount` reports how many are shown.
 */
const PackagePromo = ({ marketplaceTab = 'mithilak', categoryId = null, categoryName = '', showAll = false, className = '', onCount, showHeading = true }) => {
  const [packages, setPackages] = useState([]);

  useEffect(() => {
    let cancelled = false;
    getPackages(marketplaceTab)
      .then((data) => { if (!cancelled) setPackages(Array.isArray(data) ? data : (data?.data || [])); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [marketplaceTab]);

  const inCategory = Boolean(categoryId || categoryName);
  // Only a name to go on (no id): a category named like "Packages" lists them all.
  const linkedHere = categoryId ? packages.some((p) => (p.categoryIds || []).includes(String(categoryId))) : false;
  // The category's "All" view lists every package of the tab once any package lives here.
  const shown = (!inCategory || (showAll && linkedHere))
    ? packages
    : categoryId
      ? packages.filter((p) => (p.categoryIds || []).includes(String(categoryId)))
      : (/packag|combo|पैकेज/i.test(categoryName) ? packages : []);
  const count = shown.length;
  useEffect(() => { onCount?.(count); }, [count, onCount]);
  if (!count) return null;

  return <PackageSlider packages={shown} className={className} testId="package-promo" showHeading={showHeading} />;
};

export default PackagePromo;
