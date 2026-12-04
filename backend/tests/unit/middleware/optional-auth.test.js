const { createAuthMiddleware } = require('../../../src/middleware/authMiddleware');
const { AppError } = require('../../../src/utils/AppError');

// The cart uses optional customer auth: a guest (no token) is allowed, but a token that was
// sent and is no longer valid must NOT silently become a guest (that showed logged-in
// shoppers an empty cart until they refreshed the page).
describe('authenticateCustomer({ optional: true })', () => {
  const build = (verifyAccessToken) => createAuthMiddleware({ tokenService: { verifyAccessToken } })
    .authenticateCustomer({ optional: true });
  const run = async (mw, headers = {}) => {
    const req = { headers };
    const next = jest.fn();
    await mw(req, {}, next);
    return { req, next };
  };

  it('lets a request with no token through as a guest', async () => {
    const verify = jest.fn();
    const { req, next } = await run(build(verify), {});
    expect(next).toHaveBeenCalledWith();
    expect(req.user).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });

  it('accepts a valid token and sets the user', async () => {
    const verify = jest.fn(async () => ({ sub: 'u1', role: 'customer', jti: 'j1' }));
    const { req, next } = await run(build(verify), { authorization: 'Bearer good.token' });
    expect(next).toHaveBeenCalledWith();
    expect(req.user).toMatchObject({ id: 'u1', portal: 'customer' });
  });

  it('answers 401 for an expired token so the app can refresh it (it is NOT treated as a guest)', async () => {
    const verify = jest.fn(async () => { throw AppError.unauthorized('Invalid or expired token'); });
    const { req, next } = await run(build(verify), { authorization: 'Bearer expired.token' });
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
    expect(req.user).toBeUndefined();
  });

  it('also answers 401 for a revoked token', async () => {
    const verify = jest.fn(async () => { throw AppError.unauthorized('Token has been revoked'); });
    const { next } = await run(build(verify), { authorization: 'Bearer revoked.token' });
    expect(next.mock.calls[0][0].statusCode).toBe(401);
  });
});
