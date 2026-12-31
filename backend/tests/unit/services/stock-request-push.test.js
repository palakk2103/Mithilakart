const { NotificationService } = require('../../../src/services/notifications/NotificationService');

describe('seller push for "Notify Me" requests', () => {
  const makeService = () => {
    const service = new NotificationService({
      userNotificationRepository: {},
      notificationTemplateRepository: {},
      userRepository: {},
      userDeviceRepository: {},
      // The unread alert is removed when the customer switches off, so each "on" finds none.
      sellerNotificationRepository: { findOne: jest.fn().mockResolvedValue(null), create: jest.fn(), updateById: jest.fn() },
    });
    service._sendPushToPortal = jest.fn();
    return service;
  };
  const ask = (service, productId = 'p1') => service.syncSellerStockRequest({
    sellerId: 's1', productId, title: 'Saree', waiting: 1, isNewRequest: true,
  });

  it('buzzes the seller once when a customer switches the alert off and on repeatedly', async () => {
    const service = makeService();
    await ask(service);
    await ask(service);
    await ask(service);
    expect(service._sendPushToPortal).toHaveBeenCalledTimes(1);
    expect(service.sellerNotificationRepository.create).toHaveBeenCalledTimes(3);
  });

  it('still pushes for another product, and again after the product was restocked', async () => {
    const service = makeService();
    await ask(service);
    await ask(service, 'p2');
    await service.closeSellerStockRequest({ sellerId: 's1', productId: 'p1' });
    await ask(service);
    expect(service._sendPushToPortal).toHaveBeenCalledTimes(3);
  });
});
