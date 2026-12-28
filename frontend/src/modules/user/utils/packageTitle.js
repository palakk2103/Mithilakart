// "<category> Package", so the admin never types a heading; a name already ending in "Package" is left alone.
const SAYS_PACKAGE = /(packages?|पैकेज|প্যাকেজ)\s*$/i;

export const packageTitle = (name, t) =>
  (SAYS_PACKAGE.test(name) ? name : t('auto.namePackage', { name, defaultValue: '{{name}} Package' }));
