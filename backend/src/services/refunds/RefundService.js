const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { withTransaction } = require('../../database');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { RETURN_STATUS } = require('../../constants/pricing');
const { REFUND_METHOD, REFUND_STATUS } = require('../../constants/wallet');
const { WALLET_TX_REFERENCE } = require('../../constants/wallet');
const { withLookups } = require('../../utils/adminSearch');
const Order = require('../../models/Order');
const User = require('../../models/User');

class RefundService extends BaseService {
  constructor({
    refundRepository,
    returnRepository,
    orderItemRepository,
    walletService,
    productRepository,
    inventoryHistoryRepository,
    orderRepository = null,
    paymentService = null,
  }) {
    super();
    this.paymentService = paymentService;
    this.orderRepository = orderRepository;
    this.refundRepository = refundRepository;
    this.returnRepository = returnRepository;
    this.orderItemRepository = orderItemRepository;
    this.walletService = walletService;
    this.productRepository = productRepository;
    this.inventoryHistoryRepository = inventoryHistoryRepository;
  }

  setOrderCreditsService(service) {
    this.orderCreditsService = service;
  }

  async processRefund({ returnId, adminId, method = REFUND_METHOD.WALLET, idempotencyKey = null }) {
    if (idempotencyKey) {
      const existing = await this.refundRepository.findByIdempotencyKey(idempotencyKey);
      if (existing) return existing;
    }

    return withTransaction(async (session) => {
      const ret = await this.returnRepository.findById(returnId, { session });
      if (!ret) throw AppError.notFound('Return not found');

      if (ret.status !== RETURN_STATUS.SELLER_APPROVED && ret.status !== RETURN_STATUS.ADMIN_APPROVED) {
        throw AppError.conflict('Return must be approved before refund');
      }

      const existingRefund = await this.refundRepository.findByReturnId(returnId);
      if (existingRefund && existingRefund.status === REFUND_STATUS.COMPLETED) {
        return existingRefund;
      }

      const orderItem = await this.orderItemRepository.findById(ret.orderItemId, { session });
      const goods = orderItem ? (orderItem.unitPrice * ret.quantity) : 0;
      // Cashback given for these goods is not refunded as money.
      const paidOrder = this.orderCreditsService ? await this.orderRepository?.findById(ret.orderId, { session }) : null;
      const share = paidOrder ? this.orderCreditsService.cashbackShare(paidOrder, goods) : 0;
      const amount = Math.max(0, Math.round((goods - share) * 100) / 100);

      let refund = existingRefund;
      if (!refund) {
        refund = await this.refundRepository.create({
          returnId: ret._id,
          orderId: ret.orderId,
          userId: ret.userId,
          amount,
          method,
          status: REFUND_STATUS.PROCESSING,
          idempotencyKey,
          processedBy: adminId,
        }, session);
      }

      // "source" sends the money back to the card/UPI that paid. It used to
      // mark the refund completed without moving any money.
      if (method === REFUND_METHOD.SOURCE) {
        const order = await this.orderRepository?.findById(ret.orderId, { session });
        if (!order || order.paymentMethod === 'cod') {
          throw AppError.validation('Cash on Delivery orders can only be refunded to the wallet');
        }
        if (!this.paymentService) throw AppError.serviceUnavailable('Online refunds are not available');
        const result = await this.paymentService.refundOrderPayment(ret.orderId, { amount, reason: `return:${ret._id}` });
        if (!result.refunded) {
          throw AppError.conflict('This order has no online payment left to refund — use wallet instead');
        }
      }

      if (method === REFUND_METHOD.WALLET) {
        await this.walletService.credit({
          userId: ret.userId,
          amount,
          referenceType: WALLET_TX_REFERENCE.REFUND,
          referenceId: refund._id,
          description: `Refund for return ${ret._id}`,
          idempotencyKey: idempotencyKey ? `wallet:${idempotencyKey}` : null,
          session,
        });
      }

      await this.productRepository.incrementStock(ret.productId, ret.quantity, session);

      await this.returnRepository.updateById(ret._id, { status: RETURN_STATUS.REFUNDED }, session);
      await this.refundRepository.updateById(refund._id, {
        status: REFUND_STATUS.COMPLETED,
        processedAt: new Date(),
      }, session);

      return refund;
    });
  }

  async list(query = {}) {
    const pagination = parsePagination(query);
    const filter = query.status ? { status: query.status } : {};

    const [items, total] = await Promise.all([
      this.refundRepository.find(filter, { sort: '-createdAt', skip: pagination.skip, limit: pagination.limit }),
      this.refundRepository.count(filter),
    ]);

    // The admin list shows, and is searched by, the order number and the customer's name.
    const rows = await withLookups(items, [
      { key: 'orderId', model: Order, field: 'orderNumber', as: 'orderNumber' },
      { key: 'userId', model: User, field: 'name', as: 'userName' },
    ]);
    return { items: rows, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async getById(id) {
    const refund = await this.refundRepository.findById(id);
    if (!refund) throw AppError.notFound('Refund not found');
    return refund;
  }
}

module.exports = { RefundService };
