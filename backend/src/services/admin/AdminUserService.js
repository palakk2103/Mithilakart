const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');

class AdminUserService extends BaseService {
  constructor({ userRepository, walletRepository, orderRepository }) {
    super();
    this.userRepository = userRepository;
    this.walletRepository = walletRepository;
    this.orderRepository = orderRepository;
  }

  async list(query = {}) {
    const pagination = parsePagination(query);
    const filter = { deletedAt: null };
    if (query.status) filter.status = query.status;
    // Search by customer id (MK000123), name, email or phone.
    const search = String(query.search || query.q || '').trim().slice(0, 80);
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ customerId: rx }, { name: rx }, { email: rx }, { phone: rx }];
    }

    const [items, total] = await Promise.all([
      this.userRepository.find(filter, { sort: '-createdAt', skip: pagination.skip, limit: pagination.limit }),
      this.userRepository.count(filter),
    ]);

    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async getById(id) {
    const user = await this.userRepository.findById(id);
    if (!user || user.deletedAt) throw AppError.notFound('User not found');
    return user;
  }

  async create(payload = {}) {
    const name = String(payload.name || '').trim();
    const email = payload.email ? String(payload.email).trim().toLowerCase() : undefined;
    const rawPhone = String(payload.phone || '').replace(/\D/g, '').slice(-10);
    if (!name) throw AppError.badRequest('Customer name is required');
    if (!email && rawPhone.length !== 10) throw AppError.badRequest('Provide a valid email or 10-digit phone number');
    const orConds = [];
    if (email) orConds.push({ email });
    if (rawPhone.length === 10) orConds.push({ phone: rawPhone });
    if (orConds.length) {
      const existing = await this.userRepository.findOne({ $or: orConds, deletedAt: null });
      if (existing) throw AppError.conflict('A customer with this email or phone already exists');
    }
    const status = String(payload.status || 'active').toLowerCase() === 'inactive' ? 'suspended' : 'active';
    const user = await this.userRepository.create({
      name,
      ...(email ? { email } : {}),
      ...(rawPhone.length === 10 ? { phone: rawPhone, countryCode: '+91', isPhoneVerified: true } : {}),
      status,
    });
    return user;
  }

  async update(id, payload = {}) {
    const user = await this.getById(id);
    const patch = {};
    if (payload.name !== undefined && String(payload.name).trim()) patch.name = String(payload.name).trim();
    if (payload.email !== undefined) patch.email = String(payload.email).trim().toLowerCase() || undefined;
    if (payload.phone !== undefined) {
      const digits = String(payload.phone).replace(/\D/g, '').slice(-10);
      if (digits.length === 10) { patch.phone = digits; patch.countryCode = '+91'; }
    }
    if (payload.status !== undefined) {
      patch.status = String(payload.status).toLowerCase() === 'inactive' ? 'suspended' : 'active';
    }
    return this.userRepository.updateById(user._id, patch);
  }

  async updateStatus(id, status) {
    const user = await this.getById(id);
    return this.userRepository.updateById(user._id, { status });
  }

  async block(id) {
    return this.updateStatus(id, 'blocked');
  }

  async unblock(id) {
    return this.updateStatus(id, 'active');
  }

  async suspend(id) {
    return this.updateStatus(id, 'suspended');
  }

  async getWallet(id) {
    await this.getById(id);
    const wallet = await this.walletRepository.findByUserId(id);
    return wallet || { balance: 0, currency: 'INR' };
  }

  async getOrders(id, query = {}) {
    const pagination = parsePagination(query);
    const [items, total] = await Promise.all([
      this.orderRepository.findByUser(id, { sort: '-createdAt', skip: pagination.skip, limit: pagination.limit }),
      this.orderRepository.count({ userId: id }),
    ]);
    return { items, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  exportCsv(query = {}) {
    return this.list({ ...query, limit: 1000 }).then(({ items }) => {
      const header = 'customerId,id,name,email,phone,status,createdAt\n';
      const rows = items.map((u) =>
        [u.customerId, u._id, u.name, u.email, u.phone, u.status, u.createdAt].join(',')
      ).join('\n');
      return header + rows;
    });
  }
}

module.exports = { AdminUserService };
