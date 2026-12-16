/** Puja booking: statuses and rules (mirrors frontend/src/features/purohit/booking.js). */
const BOOKING_STATUSES = [
  'pending_payment', 'pending_approval', 'confirmed', 'upcoming', 'in_progress', 'completed', 'rejected',
  'cancelled_customer', 'cancelled_purohit', 'reschedule_requested', 'rescheduled', 'payment_failed',
  'refund_pending', 'refunded', 'no_show',
];
const PAYMENT_STATUSES = ['pending', 'pay_on_service', 'paid', 'failed', 'refund_pending', 'refunded'];
const PAYMENT_METHODS = ['upi', 'card', 'pay_on_service'];
const SERVICE_MODES = ['in_person', 'online'];
const VENUES = ['home', 'temple', 'other'];
const SAMAGRI = ['customer', 'included', 'not_needed'];

const CANCELLABLE = ['pending_payment', 'pending_approval', 'confirmed', 'upcoming', 'reschedule_requested', 'rescheduled'];
const RESCHEDULABLE = ['pending_approval', 'confirmed', 'upcoming', 'rescheduled'];
// A booking in one of these statuses keeps the purohit's slot occupied.
const SLOT_BLOCKING = ['pending_payment', 'pending_approval', 'confirmed', 'upcoming', 'in_progress', 'reschedule_requested', 'rescheduled'];
// The purohit's phone number is shown to the customer only from here on.
const CONTACT_ALLOWED = ['confirmed', 'upcoming', 'in_progress', 'rescheduled', 'completed'];

module.exports = {
  BOOKING_STATUSES, PAYMENT_STATUSES, PAYMENT_METHODS, SERVICE_MODES, VENUES, SAMAGRI,
  CANCELLABLE, RESCHEDULABLE, SLOT_BLOCKING, CONTACT_ALLOWED,
};
