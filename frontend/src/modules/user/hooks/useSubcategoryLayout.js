import { usePublicConfig } from '../../../shared/config/publicConfig';
import { normalizeBox } from '../../../shared/theme/categoryBox';

/**
 * How a category page shows its sub-category tiles: the admin's choice for `section`
 * ('scroll' | 'grid'), or `pageDefault` when the admin has not chosen.
 */
export const useSubcategoryLayout = (section, pageDefault) =>
  normalizeBox(usePublicConfig().categoryBox?.[section]).layout || pageDefault;
