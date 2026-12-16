const mongoose = require('mongoose');
const { BOOKING_STATUSES, PAYMENT_STATUSES, PAYMENT_METHODS, SERVICE_MODES, VENUES, SAMAGRI } = require('../constants/purohitBooking');

const historySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, default: Date.now },
    by: { type: String, default: 'customer' },
    note: { type: String, default: '', maxlength: 500 },
  },
  { _id: false }
);

/**
 * One puja booking (pandit × ritual card, one date and slot). Names and prices are copied in at booking time,
 * so later edits to the catalogue never change an existing booking.
 */
const purohitBookingSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // MKP-YYMMDD-XXXX, what the customer sees
    orderId: { type: String, required: true, index: true },
    // Secret that lets a guest (no login) open / change this booking. Never listed publicly.
    accessToken: { type: String, required: true, select: false },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },

    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurohitService', required: true },
    panditId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pandit', required: true, index: true },
    ritualId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurohitRitual', required: true },
    panditName: { type: String, required: true },
    ritualName: { type: String, required: true },

    date: { type: String, required: true }, // YYYY-MM-DD
    slot: { type: String, required: true },
    mode: { type: String, enum: SERVICE_MODES, required: true },
    venue: { type: String, enum: [...VENUES, ''], default: '' },
    language: { type: String, default: '' },
    address: { type: String, default: '', maxlength: 500 },
    pincode: { type: String, default: '' },
    name: { type: String, required: true, maxlength: 120 },
    phone: { type: String, required: true },
    participants: { type: Number, default: 1 },
    samagri: { type: String, enum: SAMAGRI, default: 'customer' },
    notes: { type: String, default: '', maxlength: 1000 },

    customer: { name: String, phone: String },
    totals: {
      dakshina: { type: Number, default: 0 },
      samagri: { type: Number, default: 0 },
      travel: { type: Number, default: 0 },
      travelPending: { type: Boolean, default: false },
      total: { type: Number, default: 0 },
    },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, required: true },
    status: { type: String, enum: BOOKING_STATUSES, required: true },
    statusHistory: { type: [historySchema], default: [] },

    requestedDate: { type: String, default: null },
    requestedSlot: { type: String, default: null },
    customerConfirmedAt: { type: Date, default: null },
    review: { type: new mongoose.Schema({ rating: Number, text: String, at: Date }, { _id: false }), default: null },

    // `panditId|date|slot` of the slot(s) this booking holds (its own, plus a requested new one). Unique, so two
    // customers can never hold the same purohit slot. Unset once the booking no longer blocks the slot.
    slotKeys: { type: [String], default: undefined },
  },
  { timestamps: true, collection: 'purohit_bookings' }
);

purohitBookingSchema.index({ slotKeys: 1 }, { unique: true, partialFilterExpression: { slotKeys: { $exists: true } } });
purohitBookingSchema.index({ createdAt: -1 });

module.exports = mongoose.models.PurohitBooking || mongoose.model('PurohitBooking', purohitBookingSchema);
