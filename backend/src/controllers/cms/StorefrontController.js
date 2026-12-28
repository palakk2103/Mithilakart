const { BaseController } = require('../../core/BaseController');
const { asyncHandler } = require('../../utils/asyncHandler');
const { ApiResponse } = require('../../utils/ApiResponse');

class StorefrontController extends BaseController {
  constructor(storefrontService) {
    super(storefrontService);
    this.bindMethods(['getHome', 'getFlowHome', 'getBanners', 'getCategoryListingBanners', 'getConfig', 'getHeaderTabs', 'getYouPopup', 'getHelpCenter']);
  }

  getHome = asyncHandler(async (req, res) => {
    const lang = req.language || req.query.lang || 'en';
    const data = await this.service.getHome(req.query.commerceFlow || 'standard', lang);
    return ApiResponse.success(res, data);
  });

  getFlowHome = asyncHandler(async (req, res) => {
    const lang = req.language || req.query.lang || 'en';
    const data = await this.service.getHome(req.params.flow, lang);
    return ApiResponse.success(res, data);
  });

  getBanners = asyncHandler(async (req, res) => {
    const placement = ['cart', 'tab_top', 'page'].includes(req.query.placement) ? req.query.placement : 'home';
    const data = await this.service.getBanners(req.query.commerceFlow || 'standard', placement, String(req.query.page || ''));
    return ApiResponse.success(res, data);
  });

  getCategoryListingBanners = asyncHandler(async (req, res) => {
    const data = await this.service.getCategoryListingBanners(req.params.categoryId);
    return ApiResponse.success(res, data);
  });

  getConfig = asyncHandler(async (req, res) => {
    const data = await this.service.getPublicConfig();
    return ApiResponse.success(res, data);
  });

  getHeaderTabs = asyncHandler(async (req, res) => {
    const data = await this.service.getHeaderTabs();
    return ApiResponse.success(res, data);
  });

  getHelpCenter = asyncHandler(async (req, res) => {
    const data = await this.service.getHelpCenter();
    return ApiResponse.success(res, data);
  });

  getYouPopup = asyncHandler(async (req, res) => {
    const data = await this.service.getYouPopup();
    return ApiResponse.success(res, data);
  });
}

module.exports = {
  StorefrontController,
};
