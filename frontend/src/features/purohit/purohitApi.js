import { customerApi, adminApiClient } from '../../shared/api/client';

/** Purohit & Ritual Services — server API. Public reads use the shopper client, admin writes the admin one. */
export const purohitApi = {
  publicCatalog: () => customerApi.get('/purohit/catalog'),

  adminCatalog: () => adminApiClient.get('/purohit/catalog'),
  updateSettings: (patch) => adminApiClient.put('/purohit/settings', patch),

  createRitual: (body) => adminApiClient.post('/purohit/rituals', body),
  updateRitual: (id, body) => adminApiClient.put(`/purohit/rituals/${id}`, body),
  deleteRitual: (id) => adminApiClient.delete(`/purohit/rituals/${id}`),

  createPandit: (body) => adminApiClient.post('/purohit/pandits', body),
  savePandit: (id, body) => adminApiClient.put(`/purohit/pandits/${id}`, body),
  patchPandit: (id, body) => adminApiClient.patch(`/purohit/pandits/${id}`, body),
  deletePandit: (id) => adminApiClient.delete(`/purohit/pandits/${id}`),

  createService: (body) => adminApiClient.post('/purohit/services', body),
  updateService: (id, body) => adminApiClient.put(`/purohit/services/${id}`, body),
  deleteService: (id) => adminApiClient.delete(`/purohit/services/${id}`),
  reorderHome: (ids) => adminApiClient.post('/purohit/services/home-order', { ids }),

  // Bookings — customer (a guest proves ownership with the booking's token)
  availability: () => customerApi.get('/purohit/availability'),
  reviews: () => customerApi.get('/purohit/reviews'),
  createBooking: (body) => customerApi.post('/purohit/bookings', body),
  releaseBooking: (orderId) => customerApi.post('/purohit/bookings/release', { orderId }),
  myBookings: (refs) => customerApi.post('/purohit/bookings/mine', { refs }),
  cancelBooking: (code, body) => customerApi.post(`/purohit/bookings/${code}/cancel`, body),
  rescheduleBooking: (code, body) => customerApi.post(`/purohit/bookings/${code}/reschedule`, body),
  completeBooking: (code, body) => customerApi.post(`/purohit/bookings/${code}/complete`, body),
  reviewBooking: (code, body) => customerApi.post(`/purohit/bookings/${code}/review`, body),

  // Bookings — admin
  adminBookings: () => adminApiClient.get('/purohit/bookings'),
  setBookingStatus: (code, body) => adminApiClient.patch(`/purohit/bookings/${code}/status`, body),
  setPaymentStatus: (code, body) => adminApiClient.patch(`/purohit/bookings/${code}/payment`, body),
  deleteBooking: (code) => adminApiClient.delete(`/purohit/bookings/${code}`),

  removeSamples: () => adminApiClient.delete('/purohit/samples'),
  importLegacy: (payload) => adminApiClient.post('/purohit/import', payload),
};

export default purohitApi;
