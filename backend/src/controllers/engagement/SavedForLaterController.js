const { BaseController } = require('../../core/BaseController');
const { ApiResponse } = require('../../utils/ApiResponse');
const { asyncHandler } = require('../../utils/asyncHandler');

class SavedForLaterController extends BaseController {
  constructor(savedForLaterService) {
    super(savedForLaterService);
    this.bindMethods(['list', 'add', 'remove']);
  }

  list = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.list(req.user.id)));

  add = asyncHandler(async (req, res) => ApiResponse.created(res, await this.service.add(req.user.id, req.body)));

  remove = asyncHandler(async (req, res) => (
    ApiResponse.success(res, await this.service.remove(req.user.id, req.params.productId, req.query.marketplaceTab))
  ));
}

module.exports = { SavedForLaterController };
