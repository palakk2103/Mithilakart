import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useVendorStore from '../../../store/useVendorStore';
import { flowHomePath } from '../utils/flowHome';

/**
 * A banner saved without a link carries "/vendor/home". It means "the home of the section you are in",
 * not Mithilakart's: opening that one under a Quick Shop header mixed the two sections up.
 */
export const isSectionHomeLink = (link) => {
  const path = String(link || '').replace(window.location.origin, '').split(/[?#]/)[0];
  return /^\/?(vendor|market)(\/home)?\/?$/.test(path);
};

/** What tapping a banner does, the same for every banner in the app. */
export default function useOpenBannerLink() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback((link) => {
    if (!link) return;
    if (isSectionHomeLink(link)) {
      const home = flowHomePath(useVendorStore.getState().activeFlow);
      if (pathname.replace(/^\/vendor(?=\/)/, '') === home) window.scrollTo({ top: 0, behavior: 'smooth' });
      else navigate(home);
      return;
    }
    if (/^https?:\/\//i.test(link)) window.location.assign(link);
    else navigate(link);
  }, [navigate, pathname]);
}
