import { test, expect, type APIRequestContext } from '@playwright/test';
import { runIfEnv } from '../../../env/runIfEnv';
import { AUTHOR } from '../../support/users';
import { cookieAttributes, guestContext, isNullOrString, login, sessionFor, setCookies } from '../../support/api';

// Catalog: vault/sources/test-catalog/blog-api.md, "Authentication" (SCRUM-15). Reads and login attempts only.
// TC-API-011 (wrong password) is not written yet: a lockout risk on the shared AUTHOR account is undecided.
test.describe('Auth API (dev)', () => {
  runIfEnv(test, ['dev']);

  let client: APIRequestContext;

  test.beforeEach(async () => {
    client = await guestContext();
  });

  test.afterEach(async () => {
    await client.dispose();
  });

  test('TC-API-010 author login returns a token and a complete user without password_hash', async () => {
    const res = await login(client, AUTHOR);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.token).toEqual(expect.any(String));
    expect(body.token.length).toBeGreaterThan(0);
    expect(Number.isInteger(body.user.id)).toBe(true);
    expect(body.user.email).toBe(AUTHOR.email);
    expect(body.user.display_name).toEqual(expect.any(String));
    expect(body.user.display_name.length).toBeGreaterThan(0);
    expect(['admin', 'author']).toContain(body.user.role);
    expect(isNullOrString(body.user.bio)).toBe(true);
    expect(body.user.created_at).toEqual(expect.any(String));
    expect(body.user.created_at.length).toBeGreaterThan(0);
    expect(JSON.stringify(body)).not.toContain('password_hash');
  });

  test('TC-API-012 login with an unknown email is refused with 401 and no token', async ({}, testInfo) => {
    const email = `qa-auto-${testInfo.testId}-${Date.now()}@example.test`;
    const res = await client.post('/api/auth/login', { data: { email, password: 'qa-auto-not-a-password' } });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.error).toEqual(expect.any(String));
    expect(body.message).toEqual(expect.any(String));
    expect(body).not.toHaveProperty('token');
    expect(body.message).not.toContain(email);
    expect(setCookies(res)).toEqual([]);
  });

  test('TC-API-013 /me returns the user who owns the token', async () => {
    const author = await sessionFor(AUTHOR);
    try {
      const res = await author.ctx.get('/api/auth/me');
      expect(res.status()).toBe(200);
      const body = await res.json();
      // {user: {…}} was observed on 2026-12-19; the contract documents no shape (catalog Q10).
      expect(body.user.id).toBe(author.userId);
      expect(body.user.email).toBe(AUTHOR.email);
      expect(JSON.stringify(body)).not.toContain('password_hash');
    } finally {
      await author.ctx.dispose();
    }
  });

  test('TC-API-014 /me without a token is refused with 401', async () => {
    const res = await client.get('/api/auth/me');
    expect(res.status()).toBe(401);
  });

  test('TC-API-015 login cookie is HttpOnly, SameSite=Lax and Secure on https', async () => {
    const res = await login(client, AUTHOR);
    expect(res.status()).toBe(200);
    const cookies = setCookies(res);
    expect(cookies.length).toBeGreaterThan(0);
    const attributes = cookieAttributes(cookies[0]);
    expect(attributes).toContain('httponly');
    expect(attributes).toContain('samesite=lax');
    // Both approved targets use https, so Secure is always expected; the http branch is unreachable.
    expect(attributes).toContain('secure');
  });

  test('TC-API-077 login with a missing email or password is refused without a token or a session', async ({}, testInfo) => {
    // Unknown qa-auto address only, so the shared AUTHOR account is never at risk of a lockout (TC-API-011).
    // The exact status is undocumented (catalog Q2), so a client error is asserted, not one code.
    const email = `qa-auto-${testInfo.testId}-${Date.now()}@example.test`;
    const attempts = [
      { missing: 'password', data: { email } },
      { missing: 'email', data: { password: 'qa-auto-not-a-password' } },
    ];
    for (const attempt of attempts) {
      const res = await client.post('/api/auth/login', { data: attempt.data });
      expect(res.status(), `missing ${attempt.missing}`).toBeGreaterThanOrEqual(400);
      expect(res.status(), `missing ${attempt.missing}`).toBeLessThan(500);
      expect(await res.json(), `missing ${attempt.missing}`).not.toHaveProperty('token');
      expect(setCookies(res), `missing ${attempt.missing}`).toEqual([]);
    }
    expect((await client.get('/api/auth/me')).status(), 'the context is still not signed in').toBe(401);
  });
});
