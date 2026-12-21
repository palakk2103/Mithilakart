import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getHome } from '../services/storefrontApi';
import { mapNavChips } from './mappers';

// Chips last seen per flow, so a page opened again shows its row straight away (then refreshes).
const lastChips = {};

/**
 * Header category chips that admin created for one tab (Category Chips → Quick Shop / Fresh & Grocery ...).
 * `commerceFlow`: 'quick_shop' | 'fresh_grocery'. Returns [] while loading or when admin set none, so the
 * page shows no chip row at all in that case.
 */
export const useTabChips = (commerceFlow) => {
  const { i18n } = useTranslation();
  const lang = i18n?.language;
  const [state, setState] = useState(() => ({ flow: commerceFlow, chips: lastChips[commerceFlow] || [] }));

  useEffect(() => {
    let cancelled = false;
    getHome(commerceFlow)
      .then((res) => {
        if (cancelled) return;
        const data = res?.data ?? res;
        const chips = mapNavChips(data?.chips || []);
        lastChips[commerceFlow] = chips;
        setState({ flow: commerceFlow, chips });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [commerceFlow, lang]);

  // The same page serves both tabs; never show the other tab's chips while the new ones load.
  return state.flow === commerceFlow ? state.chips : (lastChips[commerceFlow] || []);
};
