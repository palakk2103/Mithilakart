import { usePublicConfig } from '../../../shared/config/publicConfig';
import { normalizeBox } from '../../../shared/theme/categoryBox';

/**
 * How a category page shows its sub-category tiles ('scroll' | 'grid'): the admin's choice for the
 * main category `categoryId`, else the choice for `section`, else `pageDefault`.
 */
export const useSubcategoryLayout = (section, pageDefault, categoryId) => {
  const box = normalizeBox(usePublicConfig().categoryBox?.[section]);
  return box.categories?.[categoryId]?.layout || box.layout || pageDefault;
};

/** The same for the collections under a sub-category; a section follows its sub-category choice until set. */
export const useCollectionLayout = (section, pageDefault, categoryId) => {
  const box = normalizeBox(usePublicConfig().categoryBox?.[section]);
  return box.categories?.[categoryId]?.childLayout || box.childLayout || box.layout || pageDefault;
};
