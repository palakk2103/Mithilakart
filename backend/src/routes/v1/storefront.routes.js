const express = require('express');
const Joi = require('joi');
const { validateParams } = require('../../middleware/validate');
const { objectIdSchema } = require('../../validators/common.validator');

function createStorefrontRoutes(controller, categoryLandingController = null) {
  const router = express.Router();

  router.get('/home', controller.getHome);
  router.get('/config', controller.getConfig);
  router.get('/header-tabs', controller.getHeaderTabs);
  router.get('/you-popup', controller.getYouPopup);
  router.get('/help-center', controller.getHelpCenter);
  router.get('/banners', controller.getBanners);
  router.get(
    '/category-banners/:categoryId',
    validateParams(Joi.object({ categoryId: objectIdSchema })),
    controller.getCategoryListingBanners
  );
  if (categoryLandingController) {
    router.get(
      '/category-landing/:categoryId',
      validateParams(Joi.object({ categoryId: objectIdSchema })),
      categoryLandingController.getPublic
    );
    // "View All" of one landing section (saved section id, or a built-in "auto-*" one).
    router.get(
      '/category-landing/:categoryId/sections/:sectionId/products',
      validateParams(Joi.object({
        categoryId: objectIdSchema,
        sectionId: Joi.string().pattern(/^([a-f0-9]{24}|auto-[a-z_]+)$/).required(),
      })),
      categoryLandingController.getPublicSection
    );
  }
  router.get('/:flow/home', controller.getFlowHome);

  return router;
}

module.exports = {
  createStorefrontRoutes,
};
