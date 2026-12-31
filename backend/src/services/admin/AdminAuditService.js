const { BaseService } = require('../../core/BaseService');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { withLookups } = require('../../utils/adminSearch');
const AdminUser = require('../../models/AdminUser');

class AdminAuditService extends BaseService {
  constructor({ auditLogRepository }) {
    super();
    this.auditLogRepository = auditLogRepository;
  }

  async listLogs(query = {}) {
    const pagination = parsePagination(query);
    const filter = {};
    if (query.adminId) filter.adminId = query.adminId;
    if (query.action) filter.action = query.action;

    const [items, total] = await Promise.all([
      this.auditLogRepository.list(filter, { sort: '-createdAt', skip: pagination.skip, limit: pagination.limit }),
      this.auditLogRepository.count(filter),
    ]);

    const named = await withLookups(items, [{ key: 'adminId', model: AdminUser, field: 'name', as: 'adminName' }]);
    // A failed sign-in has no account; the email that was tried says who it was.
    const rows = named.map((log) => ({
      ...log,
      ...(log.adminName || !log.metadata?.email ? {} : { adminName: log.metadata.email }),
      ...(log.targetType ? { target: log.targetType } : {}),
    }));
    return { items: rows, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
  }

  async listLoginHistory(query = {}) {
    return this.listLogs({ ...query, action: 'admin.login' });
  }
}

module.exports = { AdminAuditService };
