const { BaseController } = require('../../core/BaseController');
const { ApiResponse } = require('../../utils/ApiResponse');
const { asyncHandler } = require('../../utils/asyncHandler');

class PurohitController extends BaseController {
  constructor(catalogService, bookingService) {
    super(catalogService);
    this.bookings = bookingService;
    this.bindMethods([]);
  }

  publicCatalog = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.getPublicCatalog()));

  adminCatalog = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.getAdminCatalog()));

  updateSettings = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.updateSettings(req.body)));

  createRitual = asyncHandler(async (req, res) => ApiResponse.created(res, await this.service.saveRitual(null, req.body)));

  updateRitual = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.saveRitual(req.params.id, req.body)));

  deleteRitual = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.deleteRitual(req.params.id)));

  createPandit = asyncHandler(async (req, res) => ApiResponse.created(res, await this.service.savePandit(null, req.body)));

  updatePandit = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.savePandit(req.params.id, req.body)));

  patchPandit = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.updatePandit(req.params.id, req.body)));

  deletePandit = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.deletePandit(req.params.id)));

  createService = asyncHandler(async (req, res) => ApiResponse.created(res, await this.service.saveService(null, req.body)));

  updateService = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.saveService(req.params.id, req.body)));

  deleteService = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.deleteService(req.params.id)));

  reorderHome = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.reorderHomeServices(req.body.ids)));

  removeSamples = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.removeSamples()));

  importLegacy = asyncHandler(async (req, res) => ApiResponse.success(res, await this.service.importLegacy(req.body)));

  // ── bookings: customer ──
  _auth = (req) => ({ token: req.body?.token || null, userId: req.user?.id || req.user?._id || null });

  availability = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.availability({ panditId: req.query.panditId || null })));

  reviews = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.reviews()));

  createBooking = asyncHandler(async (req, res) => ApiResponse.created(res, await this.bookings.createOrder(req.body, { userId: req.user?.id || req.user?._id || null })));

  releaseBooking = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.release(req.body.orderId, req.user?.id || req.user?._id)));

  myBookings = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.mine({ refs: req.body.refs || [], userId: req.user?.id || req.user?._id || null })));

  cancelBooking = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.cancel(req.params.code, this._auth(req), req.body.reason)));

  rescheduleBooking = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.requestReschedule(req.params.code, this._auth(req), req.body)));

  completeBooking = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.confirmCompletion(req.params.code, this._auth(req))));

  reviewBooking = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.addReview(req.params.code, this._auth(req), req.body)));

  // ── bookings: admin ──
  adminBookings = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.listAdmin()));

  setBookingStatus = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.setStatus(req.params.code, req.body.status, req.body.note)));

  setPaymentStatus = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.setPaymentStatus(req.params.code, req.body.paymentStatus)));

  deleteBooking = asyncHandler(async (req, res) => ApiResponse.success(res, await this.bookings.remove(req.params.code)));
}

module.exports = { PurohitController };
