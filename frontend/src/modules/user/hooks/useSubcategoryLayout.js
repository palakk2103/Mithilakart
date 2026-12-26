import { usePublicConfig } from '../../../shared/config/publicConfig';
import { normalizeBox } from '../../../shared/theme/categoryBox';

/**
 * How a category page shows its sub-category tiles: the admin's choice for `section`
 * ('scroll' | 'grid'), or `pageDefault` when the admin has not chosen.
 */
export const useSubcategoryLayout = (section, pageDefault) =>
  normalizeBox(usePublicConfig().categoryBox?.[section]).layout || pageDefault;

/** The same for the collections under a sub-category; follows the sub-category choice until set. */
export const useCollectionLayout = (section, pageDefault) => {
  const box = normalizeBox(usePublicConfig().categoryBox?.[section]);
  return box.childLayout || box.layout || pageDefault;
};
