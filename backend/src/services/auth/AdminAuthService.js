const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { PORTALS } = require('../../constants/portals');
const { ADMIN_STATUS } = require('../../constants/auth');

class AdminAuthService extends BaseService {
  constructor(dependencies) {
    super();
    this.adminUserRepository = dependencies.adminUserRepository;
    this.auditLogRepository = dependencies.auditLogRepository;
    this.passwordService = dependencies.passwordService;
    this.permissionService = dependencies.permissionService;
    this.tokenService = dependencies.tokenService;
    this.sessionService = dependencies.sessionService;
  }

  async login({ email, password, deviceId }, sessionMeta) {
    const admin = await this.adminUserRepository.findByEmailWithRole(email);

    if (!admin) {
      await this._logAttempt(null, false, sessionMeta, { email });
      throw AppError.unauthorized('Invalid email or password');
    }

    if (this.passwordService.isLocked(admin)) {
      throw AppError.rateLimited(
        `Account locked. Try again in ${this.passwordService.getLockoutRemainingMinutes(admin)} minutes`
      );
    }

    const passwordValid = await this.passwordService.compare(password, admin.passwordHash);

    if (!passwordValid) {
      const updated = await this.adminUserRepository.incrementFailedAttempts(admin._id);

      if (this.passwordService.shouldLockAccount(updated.failedLoginAttempts)) {
        await this.adminUserRepository.setLockUntil(
          admin._id,
          this.passwordService.getLockUntilDate()
        );
      }

      await this._logAttempt(admin._id, false, sessionMeta, { email });
      throw AppError.unauthorized('Invalid email or password');
    }

    if (admin.status !== ADMIN_STATUS.ACTIVE) {
      await this._logAttempt(admin._id, false, sessionMeta, { email, reason: 'inactive' });
      throw AppError.forbidden('Admin account is inactive');
    }

    await this.adminUserRepository.resetFailedAttempts(admin._id);

    const permissions = this.permissionService.resolvePermissions(admin, admin.roleId);

    const tokens = await this.tokenService.issueTokenPair({
      portal: PORTALS.ADMIN,
      subject: admin._id.toString(),
      role: 'admin',
      claims: { permissions },
      sessionMeta: { ...sessionMeta, deviceId },
    });

    await this.sessionService.trackDevice({
      userId: admin._id,
      portal: PORTALS.ADMIN,
      deviceId,
      userAgent: sessionMeta.userAgent,
    });

    await this._logAttempt(admin._id, true, sessionMeta, { email });

    return {
      admin: this._serializeAdmin(admin, permissions),
      tokens,
    };
  }

  async getProfile(adminId) {
    const admin = await this.adminUserRepository.findById(adminId);

    if (!admin) {
      throw AppError.notFound('Admin user not found');
    }

    const populated = await this.adminUserRepository.findByEmailWithRole(admin.email);
    const permissions = this.permissionService.resolvePermissions(populated, populated.roleId);

    return this._serializeAdmin(populated, permissions);
  }

  async updateProfile(adminId, { name, email, currentPassword }, sessionMeta = {}) {
    const admin = await this._findAccount(adminId);
    const update = {};

    if (name && name !== admin.name) update.name = name;

    const newEmail = email?.toLowerCase();
    if (newEmail && newEmail !== admin.email) {
      if (!currentPassword) {
        throw AppError.validation('Enter your current password to change the login email');
      }
      await this._verifyCurrentPassword(admin, currentPassword);
      // Deleted accounts keep their address too (the index is unique).
      if (await this.adminUserRepository.exists({ email: newEmail, _id: { $ne: admin._id } })) {
        throw AppError.conflict('Another admin already uses this email');
      }
      update.email = newEmail;
    }

    if (Object.keys(update).length) {
      await this.adminUserRepository.updateById(adminId, update);
      await this._logAccountChange(adminId, 'admin.account.update', { changed: Object.keys(update) }, sessionMeta);
    }

    return this.getProfile(adminId);
  }

  async changePassword(adminId, { currentPassword, newPassword }, sessionMeta = {}) {
    const admin = await this._findAccount(adminId);

    await this._verifyCurrentPassword(admin, currentPassword);
    if (newPassword === currentPassword) {
      throw AppError.validation('The new password must be different from the current one');
    }

    this.passwordService.validateStrength(newPassword);
    await this.passwordService.assertNotReused(newPassword, admin.passwordHistory);

    const passwordHash = await this.passwordService.hash(newPassword);
    const passwordHistory = this.passwordService.buildUpdatedHistory(
      admin.passwordHash,
      admin.passwordHistory
    );

    await this.adminUserRepository.updatePassword(adminId, passwordHash, passwordHistory);
    await this.tokenService.revokeAllSessions(adminId, PORTALS.ADMIN);
    await this._logAccountChange(adminId, 'admin.account.password', {}, sessionMeta);
  }

  async _findAccount(adminId) {
    const admin = await this.adminUserRepository.findById(adminId);

    if (!admin || admin.deletedAt) {
      throw AppError.notFound('Admin user not found');
    }

    return admin;
  }

  // Wrong guesses count towards the same lockout as the login screen. Answered with 422, not
  // 401: the panel treats a 401 as an expired session and signs the admin out.
  async _verifyCurrentPassword(admin, password) {
    if (this.passwordService.isLocked(admin)) {
      throw AppError.rateLimited(
        `Too many wrong attempts. Try again in ${this.passwordService.getLockoutRemainingMinutes(admin)} minutes`
      );
    }

    if (!(await this.passwordService.compare(password, admin.passwordHash))) {
      const updated = await this.adminUserRepository.incrementFailedAttempts(admin._id);
      if (this.passwordService.shouldLockAccount(updated.failedLoginAttempts)) {
        await this.adminUserRepository.setLockUntil(admin._id, this.passwordService.getLockUntilDate());
      }
      throw AppError.validation('Current password is incorrect');
    }

    if (admin.failedLoginAttempts) await this.adminUserRepository.resetFailedAttempts(admin._id);
  }

  async _logAccountChange(adminId, action, metadata, sessionMeta) {
    await this.auditLogRepository.logAction({
      adminId,
      action,
      targetType: 'admin_user',
      targetId: adminId,
      metadata,
      ipAddress: sessionMeta.ipAddress || null,
      userAgent: sessionMeta.userAgent || null,
      success: true,
    });
  }

  async refresh(refreshToken, sessionMeta) {
    const tokens = await this.tokenService.refreshTokens(refreshToken, PORTALS.ADMIN, sessionMeta);
    return { tokens };
  }

  async logout({ refreshToken, accessToken }) {
    await this.tokenService.logout({
      portal: PORTALS.ADMIN,
      refreshToken,
      accessToken,
    });
  }

  async _logAttempt(adminId, success, sessionMeta, metadata) {
    await this.auditLogRepository.logAdminAuthAttempt({
      adminId,
      action: 'admin.auth.login',
      targetType: 'admin_user',
      targetId: adminId,
      metadata,
      ipAddress: sessionMeta.ipAddress || null,
      userAgent: sessionMeta.userAgent || null,
      success,
    });
  }

  _serializeAdmin(admin, permissions) {
    return {
      id: admin._id,
      name: admin.name,
      email: admin.email,
      status: admin.status,
      isSuperAdmin: admin.isSuperAdmin,
      role: admin.roleId ? {
        id: admin.roleId._id,
        name: admin.roleId.name,
      } : null,
      permissions,
    };
  }
}

module.exports = {
  AdminAuthService,
};
