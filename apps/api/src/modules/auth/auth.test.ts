import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { assertSecureRuntimeConfig } from '../../config/env.js';
import {
  setAuthUserLookupForTests,
  type AuthenticatedUser,
} from '../../middleware/auth.js';
import {
  createLoginRateLimiter,
  loginRateLimiter,
} from '../../middleware/rateLimit.js';
import { AUTH_COOKIE_NAME } from '../../utils/authCookies.js';
import { signAuthToken } from '../../utils/jwt.js';
import { authService, AuthService } from './auth.service.js';
import type { AuthUserRecord } from './auth.repository.js';

const TEST_JWT_SECRET =
  '9f4c2a8b1d7e6035a9c8b4e2f1d07638a2b4c6d8e0f12345';

const SAMPLE_PASSWORD = 'DemoPassword123!';

function makeUserRecord(
  overrides: Partial<AuthUserRecord> = {},
): AuthUserRecord {
  return {
    id: '40000000-0000-4000-8000-000000000001',
    email: 'hana.sender@demo.referralbridge.local',
    passwordHash: bcrypt.hashSync(SAMPLE_PASSWORD, 4),
    fullName: 'Nurse Hana',
    role: 'SENDER_CLINICIAN',
    facilityId: '10000000-0000-4000-8000-000000000001',
    departmentId: null,
    active: true,
    ...overrides,
  };
}

function toAuthenticatedUser(record: AuthUserRecord): AuthenticatedUser {
  return {
    id: record.id,
    fullName: record.fullName,
    email: record.email,
    role: record.role,
    facilityId: record.facilityId,
    departmentId: record.departmentId,
    active: record.active,
  };
}

describe('RB-004 Authentication Endpoints & Session Security', () => {
  const app = createApp();
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalDbUrl = process.env.DATABASE_URL;
  const originalClientOrigin = process.env.CLIENT_ORIGIN;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.NODE_ENV = 'test';
    loginRateLimiter.reset();
    setAuthUserLookupForTests(undefined);
  });

  afterEach(() => {
    setAuthUserLookupForTests(undefined);
    process.env.JWT_SECRET = originalJwtSecret;
    process.env.NODE_ENV = originalNodeEnv;
    process.env.DATABASE_URL = originalDbUrl;
    process.env.CLIENT_ORIGIN = originalClientOrigin;
  });

  it('POST /api/auth/login succeeds with normalized email, sets HttpOnly cookie, and omits secrets', async () => {
    const user = makeUserRecord();
    const repoService = new AuthService({
      findByEmail: vi.fn(async (email) =>
        email === user.email ? user : null,
      ),
    });
    vi.spyOn(authService, 'login').mockImplementation((input) =>
      repoService.login(input),
    );

    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({
        email: '  HANA.SENDER@Demo.ReferralBridge.Local ',
        password: SAMPLE_PASSWORD,
      });

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body).toEqual({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        facilityId: user.facilityId,
        departmentId: user.departmentId,
      },
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.token).toBeUndefined();
    expect(res.body.jwt).toBeUndefined();

    const setCookie = res.headers['set-cookie']?.[0] ?? '';
    expect(setCookie).toContain(`${AUTH_COOKIE_NAME}=`);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/');
    expect(setCookie).not.toContain('Domain=');
  });

  it('POST /api/auth/login rejects invalid password and unknown email with identical generic response', async () => {
    const user = makeUserRecord();
    const repoService = new AuthService({
      findByEmail: vi.fn(async (email) =>
        email === user.email ? user : null,
      ),
    });
    vi.spyOn(authService, 'login').mockImplementation((input) =>
      repoService.login(input),
    );

    const wrongPasswordRes = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'WrongPassword123' });

    const unknownEmailRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@demo.referralbridge.local', password: SAMPLE_PASSWORD });

    expect(wrongPasswordRes.status).toBe(401);
    expect(unknownEmailRes.status).toBe(401);
    expect(wrongPasswordRes.body).toEqual(unknownEmailRes.body);
    expect(wrongPasswordRes.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPasswordRes.headers['set-cookie']).toBeUndefined();
  });

  it('POST /api/auth/login rejects inactive users without issuing a cookie', async () => {
    const inactiveUser = makeUserRecord({ active: false });
    const repoService = new AuthService({
      findByEmail: vi.fn(async () => inactiveUser),
    });
    vi.spyOn(authService, 'login').mockImplementation((input) =>
      repoService.login(input),
    );

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: inactiveUser.email, password: SAMPLE_PASSWORD });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('POST /api/auth/login rejects missing credentials and malformed email', async () => {
    const missingRes = await request(app).post('/api/auth/login').send({});
    expect(missingRes.status).toBe(400);
    expect(missingRes.body.error.code).toBe('VALIDATION_ERROR');

    const malformedRes = await request(app).post('/api/auth/login').send({
      email: 'not-an-email',
      password: SAMPLE_PASSWORD,
    });
    expect(malformedRes.status).toBe(400);
    expect(malformedRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/me returns safe user profile for valid session cookie with no-store cache', async () => {
    const user = makeUserRecord();
    setAuthUserLookupForTests(async (id) =>
      id === user.id ? toAuthenticatedUser(user) : null,
    );
    const token = signAuthToken({ sub: user.id, role: user.role });

    const res = await request(app)
      .get('/api/me')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${token}`);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body).toEqual({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        facilityId: user.facilityId,
        departmentId: user.departmentId,
      },
    });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('GET /api/me rejects unauthenticated, invalid, expired, and inactive sessions', async () => {
    const missingCookie = await request(app).get('/api/me');
    expect(missingCookie.status).toBe(401);
    expect(missingCookie.body.error.code).toBe('UNAUTHENTICATED');

    const badJwt = await request(app)
      .get('/api/me')
      .set('Cookie', `${AUTH_COOKIE_NAME}=invalid.jwt.token`);
    expect(badJwt.status).toBe(401);

    const expiredJwt = jwt.sign(
      { sub: '40000000-0000-4000-8000-000000000001', role: 'SENDER_CLINICIAN' },
      TEST_JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '-1s' },
    );
    const expiredRes = await request(app)
      .get('/api/me')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${expiredJwt}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('UNAUTHENTICATED');

    const inactiveUser = makeUserRecord({ active: false });
    setAuthUserLookupForTests(async () => toAuthenticatedUser(inactiveUser));
    const validTokenForInactive = signAuthToken({
      sub: inactiveUser.id,
      role: inactiveUser.role,
    });
    const inactiveRes = await request(app)
      .get('/api/me')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${validTokenForInactive}`);
    expect(inactiveRes.status).toBe(403);
    expect(inactiveRes.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('POST /api/auth/logout clears the session cookie with matching attributes', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body).toEqual({ ok: true });

    const setCookie = res.headers['set-cookie']?.[0] ?? '';
    expect(setCookie).toContain(`${AUTH_COOKIE_NAME}=;`);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/');
  });

  it('rejects untrusted Origin or cross-site Sec-Fetch-Site on state-changing requests', async () => {
    const badOrigin = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://evil.example');
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.body.error.code).toBe('ORIGIN_FORBIDDEN');

    const crossSite = await request(app)
      .post('/api/auth/logout')
      .set('Sec-Fetch-Site', 'cross-site');
    expect(crossSite.status).toBe(403);
    expect(crossSite.body.error.code).toBe('ORIGIN_FORBIDDEN');
  });

  it('rate limits repeated login attempts', () => {
    const limiter = createLoginRateLimiter({
      windowMs: 60_000,
      maxAttempts: 2,
    });
    const next = vi.fn();
    const res = { setHeader: vi.fn() } as any;
    const req = {
      ip: '127.0.0.1',
      socket: { remoteAddress: '127.0.0.1' },
      body: { email: 'hana@demo.referralbridge.local' },
    } as any;

    limiter(req, res, next);
    limiter(req, res, next);
    limiter(req, res, next);

    expect(next).toHaveBeenCalledTimes(3);
    expect(next.mock.calls[0][0]).toBeUndefined();
    expect(next.mock.calls[1][0]).toBeUndefined();
    expect(next.mock.calls[2][0]?.statusCode).toBe(429);
    expect(res.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
  });

  it('fails production startup validation when JWT_SECRET or CLIENT_ORIGIN is insecure', () => {
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL = 'postgresql://user:pass@host/db?sslmode=require';
    process.env.CLIENT_ORIGIN = 'https://app.vercel.app';
    process.env.JWT_SECRET = 'short-secret';

    expect(() => assertSecureRuntimeConfig()).toThrow(/JWT_SECRET/i);

    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.CLIENT_ORIGIN = '*';
    expect(() => assertSecureRuntimeConfig()).toThrow(/CLIENT_ORIGIN/i);
  });
});
