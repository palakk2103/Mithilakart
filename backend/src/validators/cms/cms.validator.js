const Joi = require('joi');
const { objectIdSchema } = require('../common.validator');
const { COMMERCE_FLOW_VALUES, BANNER_ASPECT_RATIOS, HOME_SECTION_KEYS, UPLOAD_CONTEXTS, HEADER_CHIP_ICON_KEYS } = require('../../constants/catalog');
const { HEADING_MEDIA_TYPES, HEADING_MEDIA_POSITIONS, HEADING_ICON_KEYS } = require('../../constants/headingMedia');

const mediaUrlSchema = Joi.string().trim().custom((value, helpers) => {
  if (!value) return value;
  if ((value.startsWith('/') && !value.startsWith('//')) || value.startsWith('http://') || value.startsWith('https://')) {
    return value;
  }
  return helpers.error('any.invalid');
}, 'media url').messages({ 'any.invalid': 'Must be a valid URL or path starting with /' });

const headingMediaSchema = Joi.object({
  type: Joi.string().valid(...HEADING_MEDIA_TYPES).optional(),
  emoji: Joi.string().trim().max(16).allow('').optional(),
  iconKey: Joi.string().valid(...HEADING_ICON_KEYS).allow(null, '').optional(),
  imageUrl: mediaUrlSchema.max(2048).allow(null, '').optional(),
  position: Joi.string().valid(...HEADING_MEDIA_POSITIONS).optional(),
}).allow(null);

const { BANNER_PAGE_KEYS } = require('../../constants/bannerPages');

const bannerSchema = Joi.object({
  title: Joi.string().trim().min(2).max(120).required(),
  imageUrl: mediaUrlSchema.required(),
  linkUrl: Joi.string().trim().optional().allow(null, ''),
  categoryId: objectIdSchema.optional().allow(null, ''),
  mobileImageUrl: mediaUrlSchema.optional().allow(null, ''),
  subtitle: Joi.string().trim().max(160).optional().allow(''),
  ctaText: Joi.string().trim().max(40).optional().allow(''),
  commerceFlow: Joi.string().valid(...COMMERCE_FLOW_VALUES).optional(),
  placement: Joi.string().valid('home', 'cart', 'listing', 'tab_top', 'page').optional(),
  pageKey: Joi.string().valid(...BANNER_PAGE_KEYS).optional().allow(null, ''),
  aspectRatio: Joi.string().valid(...BANNER_ASPECT_RATIOS).optional().allow(null, ''),
  startDate: Joi.date().iso().optional().allow(null),
  endDate: Joi.date().iso().optional().allow(null),
  sortOrder: Joi.number().integer().min(0).optional(),
  isActive: Joi.boolean().optional(),
});

const bannerUpdateSchema = bannerSchema.fork(['title', 'imageUrl'], (field) => field.optional());

const { LANDING_SECTION_TYPES } = require('../../models/CategoryLandingSection');

const landingSectionSchema = Joi.object({
  title: Joi.string().trim().min(2).max(80).required(),
  titleMedia: headingMediaSchema.optional(),
  subtitle: Joi.string().trim().max(160).optional().allow(''),
  subtitleMedia: headingMediaSchema.optional(),
  sectionType: Joi.string().valid(...LANDING_SECTION_TYPES).optional(),
  productIds: Joi.array().items(objectIdSchema).max(48).unique().optional(),
  productLimit: Joi.number().integer().min(1).max(24).optional(),
  imageUrl: mediaUrlSchema.optional().allow(null, ''),
  ctaText: Joi.string().trim().max(40).optional().allow(''),
  ctaLink: Joi.string().trim().max(500).optional().allow(null, ''),
  startDate: Joi.date().iso().optional().allow(null),
  endDate: Joi.date().iso().optional().allow(null),
  sortOrder: Joi.number().integer().min(0).optional(),
  isActive: Joi.boolean().optional(),
});

const landingSectionUpdateSchema = landingSectionSchema.fork(['title'], (f) => f.optional());

const landingConfigSchema = Joi.object({
  enabled: Joi.boolean().optional(),
  blockOrder: Joi.array().items(Joi.string().max(60)).max(60).optional(),
  subcategoriesTitle: Joi.string().trim().max(80).allow('').optional(),
  subcategoriesTitleMedia: headingMediaSchema.optional(),
}).min(1);

const chipSchema = Joi.object({
  label: Joi.string().trim().min(1).max(50).required(),
  imageUrl: mediaUrlSchema.optional().allow(null, ''),
  categoryId: objectIdSchema.optional().allow(null, ''),
  commerceFlow: Joi.string().valid(...COMMERCE_FLOW_VALUES).optional(),
  sortOrder: Joi.number().integer().min(0).optional(),
  isActive: Joi.boolean().optional(),
  // React icon identifier for the header category chip — allowlisted, never
  // an arbitrary string, so the client can never smuggle in a component path.
  iconKey: Joi.string().valid(...HEADER_CHIP_ICON_KEYS).optional().allow(null, ''),
});

const chipUpdateSchema = chipSchema.fork(['label'], (field) => field.optional());

const sectionUpdateSchema = Joi.object({
  title: Joi.string().trim().min(2).max(120).required(),
  titleMedia: headingMediaSchema.optional(),
  productIds: Joi.array().items(objectIdSchema).max(50).optional(),
  // Internal path ("/categories", "/products?category=abc") or http(s) URL. '' clears it.
  viewAllLink: Joi.string()
    .trim()
    .max(500)
    .allow('')
    .pattern(/^(\/(?!\/)\S*|https?:\/\/\S+)$/)
    .optional()
    .messages({ 'string.pattern.base': 'View All link must start with "/" or http(s)://' }),
  isActive: Joi.boolean().optional(),
  sortOrder: Joi.number().integer().min(0).optional(),
});

const sectionReorderSchema = Joi.object({
  commerceFlow: Joi.string().valid(...COMMERCE_FLOW_VALUES).required(),
  orderedKeys: Joi.array().items(Joi.string().valid(...HOME_SECTION_KEYS)).min(1).required(),
});

const cmsPageSchema = Joi.object({
  title: Joi.string().trim().min(2).max(200).required(),
  content: Joi.string().min(1).required(),
  isPublished: Joi.boolean().optional(),
});

const legalPageSchema = Joi.object({
  title: Joi.string().trim().min(2).max(200).required(),
  content: Joi.string().min(1).required(),
});

const presignSchema = Joi.object({
  context: Joi.string().valid(...Object.values(UPLOAD_CONTEXTS)).required(),
  fileName: Joi.string().trim().min(1).max(255).required(),
  mimeType: Joi.string().trim().required(),
});

const confirmUploadSchema = Joi.object({
  context: Joi.string().valid(...Object.values(UPLOAD_CONTEXTS)).required(),
  storageKey: Joi.string().trim().required(),
  mimeType: Joi.string().trim().required(),
});

module.exports = {
  bannerSchema,
  bannerUpdateSchema,
  landingSectionSchema,
  landingSectionUpdateSchema,
  landingConfigSchema,
  chipSchema,
  chipUpdateSchema,
  sectionUpdateSchema,
  sectionReorderSchema,
  cmsPageSchema,
  legalPageSchema,
  presignSchema,
  confirmUploadSchema,
  headingMediaSchema,
};
