const express = require('express');
const Joi = require('joi');
const { validateBody, validateParams } = require('../../middleware/validate');
const { objectIdSchema } = require('../../validators/common.validator');
const { requirePermission } = require('../../middleware/authMiddleware');
const { headingMediaSchema } = require('../../validators/cms/cms.validator');

const url = Joi.string().trim().allow('').max(2048);
const text = (max) => Joi.string().trim().allow('').max(max);
const amount = Joi.number().min(0).max(10000000).allow(null, '');
const strList = (max = 60) => Joi.array().items(Joi.string().trim().min(1).max(max)).max(60);

const settingsSchema = Joi.object({
  sectionVisible: Joi.boolean(),
  headingMedia: headingMediaSchema, subheadingMedia: headingMediaSchema,
  ritualsTitleMedia: headingMediaSchema, panditsTitleMedia: headingMediaSchema,
  heading: text(200), subheading: text(300), ritualsTitle: text(200), panditsTitle: text(200),
  maxHomeRituals: Joi.number().integer().min(1).max(100),
  maxHomeServices: Joi.number().integer().min(1).max(100),
  posterVerifiedText: text(200), posterAvailableText: text(200), posterUnavailableText: text(200),
  posterQualificationsTitle: text(200), posterFooterText: text(200), posterPriceLabel: text(60),
  posterTemplateImage: url,
  timeSlots: strList(60).min(1),
  minLeadDays: Joi.number().integer().min(0).max(365),
  maxAdvanceDays: Joi.number().integer().min(1).max(730),
  slotHoldMinutes: Joi.number().integer().min(1).max(120),
}).min(1);

const ritualFields = {
  name: Joi.string().trim().min(1).max(120),
  image: url,
  artPalette: Joi.number().integer().min(0).max(1000),
  description: text(500),
  active: Joi.boolean(),
  featured: Joi.boolean(),
  posterTemplateImage: url,
  categoryId: objectIdSchema.allow(null, ''),
  order: Joi.number().integer().min(1).max(10000).allow(null, ''),
};
const ritualCreate = Joi.object({ ...ritualFields, name: ritualFields.name.required() });
const ritualUpdate = Joi.object(ritualFields).min(1);

const panditFields = {
  name: Joi.string().trim().min(1).max(120),
  image: url,
  designation: text(160), institution: text(200),
  available: Joi.boolean(),
  qualifications: text(1500),
  experienceYears: Joi.number().min(0).max(100),
  specializations: strList(60),
  description: text(2000),
  verified: Joi.boolean(), active: Joi.boolean(),
  languages: strList(40), location: text(120), serviceAreas: strList(80),
  onlineAvailable: Joi.boolean(),
  workingDays: Joi.array().items(Joi.number().integer().min(0).max(6)).max(7),
  gallery: Joi.array().items(url).max(30),
  phone: text(20),
};
const assignment = Joi.object({
  ritualId: objectIdSchema.required(), price: Joi.number().min(0).max(10000000).required(),
  mrp: amount.optional(), duration: text(60).optional(),
});
const panditCreate = Joi.object({ ...panditFields, name: panditFields.name.required(), assignments: Joi.array().items(assignment).max(100) });
const panditSave = Joi.object({ ...panditFields, assignments: Joi.array().items(assignment).max(100) }).min(1);
const panditPatch = Joi.object(panditFields).min(1);

const serviceFields = {
  price: Joi.number().min(0).max(10000000), mrp: amount,
  duration: text(60), note: text(500),
  active: Joi.boolean(), featured: Joi.boolean(), showOnHome: Joi.boolean(),
  badgeLine1: text(40), badgeLine2: text(40), templateImage: url,
  inPerson: Joi.boolean(), online: Joi.boolean(),
  travelCharge: amount, samagriPrice: amount,
};
const serviceCreate = Joi.object({
  ...serviceFields, price: serviceFields.price.required(),
  panditId: objectIdSchema.required(), ritualId: objectIdSchema.required(),
});
const serviceUpdate = Joi.object({ ...serviceFields, panditId: objectIdSchema, ritualId: objectIdSchema }).min(1);
const reorderSchema = Joi.object({ ids: Joi.array().items(objectIdSchema).max(500).required() });

// Whatever the admin's browser held: ids are the old local ids (any string), images already uploaded URLs.
const legacyId = Joi.string().trim().min(1).max(80).required();
const importSchema = Joi.object({
  settings: settingsSchema.optional(),
  rituals: Joi.array().items(Joi.object({ id: legacyId, order: Joi.number(), ...ritualFields, categoryId: Joi.any().strip() }).unknown(false)).max(500),
  pandits: Joi.array().items(Joi.object({ id: legacyId, isSample: Joi.boolean(), ...panditFields }).unknown(false)).max(2000),
  services: Joi.array().items(Joi.object({
    id: legacyId, panditId: legacyId, ritualId: legacyId, homeOrder: Joi.number(), isSample: Joi.boolean(), ...serviceFields,
  }).unknown(false)).max(5000),
});

const { BOOKING_STATUSES, PAYMENT_STATUSES, PAYMENT_METHODS, SERVICE_MODES, VENUES, SAMAGRI } = require('../../constants/purohitBooking');

const isoDate = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/);
const bookingForm = Joi.object({
  date: isoDate.required(), slot: Joi.string().trim().max(60).required(),
  mode: Joi.string().valid(...SERVICE_MODES).required(), venue: Joi.string().valid(...VENUES).allow('').optional(),
  language: Joi.string().trim().min(1).max(40).required(), address: text(500).optional(), pincode: Joi.string().trim().allow('').max(6).optional(),
  name: Joi.string().trim().min(2).max(120).required(), phone: Joi.string().trim().min(10).max(20).required(),
  participants: Joi.number().integer().min(1).max(500).required(), samagri: Joi.string().valid(...SAMAGRI).optional(), notes: text(1000).optional(),
}).unknown(false);
const createBookingSchema = Joi.object({
  paymentMethod: Joi.string().valid(...PAYMENT_METHODS).required(),
  customer: Joi.object({ name: text(120), phone: text(20) }).optional(),
  items: Joi.array().items(Joi.object({ serviceId: objectIdSchema.required(), form: bookingForm.required() })).min(1).max(20).required(),
});
const releaseSchema = Joi.object({ orderId: Joi.string().trim().pattern(/^order_[a-z0-9]+$/i).max(64).required() });
const bookingCode = validateParams(Joi.object({ code: Joi.string().trim().pattern(/^[A-Za-z0-9-]{6,40}$/).required() }));
const tokenField = Joi.string().trim().max(64).allow('', null);
const mineSchema = Joi.object({ refs: Joi.array().items(Joi.object({ id: Joi.string().trim().max(40).required(), token: Joi.string().trim().max(64).required() })).max(200).default([]) });
const cancelSchema = Joi.object({ token: tokenField, reason: text(500) });
const rescheduleSchema = Joi.object({ token: tokenField, date: isoDate.required(), slot: Joi.string().trim().max(60).required() });
const tokenOnlySchema = Joi.object({ token: tokenField });
const reviewSchema = Joi.object({ token: tokenField, rating: Joi.number().integer().min(1).max(5).required(), text: text(500) });
const statusSchema = Joi.object({ status: Joi.string().valid(...BOOKING_STATUSES).required(), note: text(500) });
const paymentSchema = Joi.object({ paymentStatus: Joi.string().valid(...PAYMENT_STATUSES).required() });

const objectIdParam = validateParams(Joi.object({ id: objectIdSchema }));

function createPurohitRoutes(controller, middleware) {
  const router = express.Router();
  const authAdmin = middleware.authenticateAdmin();
  const view = [authAdmin, requirePermission('banners.view')];
  const edit = [authAdmin, requirePermission('banners.edit')];
  const del = [authAdmin, requirePermission('banners.delete')];

  // Public: what the storefront shows (no purohit phone numbers).
  router.get('/purohit/catalog', controller.publicCatalog);

  // Public bookings: slot availability, reviews, and a customer's own bookings (a guest proves ownership with the token).
  const optionalAuth = middleware.authenticateCustomer({ optional: true });
  router.get('/purohit/availability', controller.availability);
  router.get('/purohit/reviews', controller.reviews);
  // Booking needs a login, like every other checkout (the same checkout places both).
  const customerAuth = middleware.authenticateCustomer();
  router.post('/purohit/bookings', customerAuth, validateBody(createBookingSchema), controller.createBooking);
  router.post('/purohit/bookings/release', customerAuth, validateBody(releaseSchema), controller.releaseBooking);
  router.post('/purohit/bookings/mine', optionalAuth, validateBody(mineSchema), controller.myBookings);
  router.post('/purohit/bookings/:code/cancel', optionalAuth, bookingCode, validateBody(cancelSchema), controller.cancelBooking);
  router.post('/purohit/bookings/:code/reschedule', optionalAuth, bookingCode, validateBody(rescheduleSchema), controller.rescheduleBooking);
  router.post('/purohit/bookings/:code/complete', optionalAuth, bookingCode, validateBody(tokenOnlySchema), controller.completeBooking);
  router.post('/purohit/bookings/:code/review', optionalAuth, bookingCode, validateBody(reviewSchema), controller.reviewBooking);

  // Admin: the whole catalogue (inactive included). Every write returns the fresh catalogue.
  router.get('/admin/purohit/catalog', ...view, controller.adminCatalog);
  router.put('/admin/purohit/settings', ...edit, validateBody(settingsSchema), controller.updateSettings);

  router.post('/admin/purohit/rituals', ...edit, validateBody(ritualCreate), controller.createRitual);
  router.put('/admin/purohit/rituals/:id', ...edit, objectIdParam, validateBody(ritualUpdate), controller.updateRitual);
  router.delete('/admin/purohit/rituals/:id', ...del, objectIdParam, controller.deleteRitual);

  router.post('/admin/purohit/pandits', ...edit, validateBody(panditCreate), controller.createPandit);
  router.put('/admin/purohit/pandits/:id', ...edit, objectIdParam, validateBody(panditSave), controller.updatePandit);
  router.patch('/admin/purohit/pandits/:id', ...edit, objectIdParam, validateBody(panditPatch), controller.patchPandit);
  router.delete('/admin/purohit/pandits/:id', ...del, objectIdParam, controller.deletePandit);

  router.post('/admin/purohit/services', ...edit, validateBody(serviceCreate), controller.createService);
  router.post('/admin/purohit/services/home-order', ...edit, validateBody(reorderSchema), controller.reorderHome);
  router.put('/admin/purohit/services/:id', ...edit, objectIdParam, validateBody(serviceUpdate), controller.updateService);
  router.delete('/admin/purohit/services/:id', ...del, objectIdParam, controller.deleteService);

  // Admin: every booking, move it through its lifecycle, set its payment status.
  const ordersView = [authAdmin, requirePermission('orders.view')];
  const ordersEdit = [authAdmin, requirePermission('orders.edit')];
  router.get('/admin/purohit/bookings', ...ordersView, controller.adminBookings);
  router.patch('/admin/purohit/bookings/:code/status', ...ordersEdit, bookingCode, validateBody(statusSchema), controller.setBookingStatus);
  router.patch('/admin/purohit/bookings/:code/payment', ...ordersEdit, bookingCode, validateBody(paymentSchema), controller.setPaymentStatus);
  router.delete('/admin/purohit/bookings/:code', ...ordersEdit, bookingCode, controller.deleteBooking);

  router.delete('/admin/purohit/samples', ...del, controller.removeSamples);
  router.post('/admin/purohit/import', ...edit, validateBody(importSchema), controller.importLegacy);

  return router;
}

module.exports = { createPurohitRoutes };
